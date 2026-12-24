import { describe, expect, it } from "vitest";
import { prisma, bindTenant, tenantPrisma } from "../src/lib/db";
import {
  checkInToProject,
  checkOutOfProject,
  getOwnOpenArrival,
  listOpenArrivals,
  listOwnArrivals,
} from "../src/lib/services/arrivals";
import { createEmployee, createProject } from "../src/lib/services/work";
import { addWorker, createCompany, projectInput } from "./helpers";

async function workerWithEmployee(admin: Awaited<ReturnType<typeof createCompany>>, email: string) {
  const worker = await addWorker(admin, email);
  const employee = await createEmployee(admin, {
    firstName: "Wes",
    lastName: "Worker",
    email,
    phone: "",
    jobTitle: "Crew",
    trade: "Labor",
    preferredLanguage: "en",
    hireDate: "",
    status: "ACTIVE",
    workerType: "W2",
  });
  return { worker, employee };
}

describe("jobsite check-in and check-out", () => {
  it("lets a worker check in and out of a company project and stores optional location only when given", async () => {
    const admin = await createCompany("Arrival Co");
    const { worker } = await workerWithEmployee(admin, `arrive-${Date.now()}@example.test`);
    const project = await createProject(admin, projectInput({ name: "Arrival Yard" }));

    const first = await checkInToProject(worker, { projectId: project.id });
    expect(first.checkedOutAt).toBeNull();
    expect(first.checkInLatitude).toBeNull();
    expect((await getOwnOpenArrival(worker))?.id).toBe(first.id);

    await expect(checkInToProject(worker, { projectId: project.id })).rejects.toMatchObject({ code: "already_checked_in" });

    const closed = await checkOutOfProject(worker, { latitude: "37.804400", longitude: "-122.271200", locationAccuracyM: "12" });
    expect(closed.checkedOutAt).toBeTruthy();
    expect(closed.checkOutLatitude?.toString()).toBe("37.8044");
    expect(await getOwnOpenArrival(worker)).toBeNull();

    const second = await checkInToProject(worker, {
      projectId: project.id,
      latitude: "37.8",
      longitude: "-122.27",
      locationAccuracyM: "8",
    });
    expect(second.checkInLatitude?.toString()).toBe("37.8");
    expect((await listOwnArrivals(worker)).length).toBe(2);
  });

  it("denies another company's project, hides another worker's punches from a worker, and lets a manager see who is checked in", async () => {
    const admin = await createCompany("Arrival Home");
    const otherAdmin = await createCompany("Arrival Other");
    const home = await workerWithEmployee(admin, `arrive-home-${Date.now()}@example.test`);
    const peer = await workerWithEmployee(admin, `arrive-peer-${Date.now()}@example.test`);
    const outsider = await workerWithEmployee(otherAdmin, `arrive-out-${Date.now()}@example.test`);
    const project = await createProject(admin, projectInput({ name: "Home Yard" }));
    const otherProject = await createProject(otherAdmin, projectInput({ name: "Other Yard" }));

    await expect(checkInToProject(home.worker, { projectId: otherProject.id })).rejects.toMatchObject({ code: "not_found" });
    await expect(checkInToProject(admin, { projectId: project.id })).rejects.toMatchObject({ code: "forbidden" });

    const homeArrival = await checkInToProject(home.worker, { projectId: project.id });
    await checkInToProject(peer.worker, { projectId: project.id });

    const own = await listOwnArrivals(home.worker);
    expect(own.map((row) => row.id)).toEqual([homeArrival.id]);
    await expect(listOwnArrivals(peer.worker)).resolves.toHaveLength(1);
    await expect(listOpenArrivals(home.worker)).rejects.toMatchObject({ code: "forbidden" });

    const managerView = await listOpenArrivals(admin);
    expect(managerView.map((row) => row.employeeId).sort()).toEqual([home.employee.id, peer.employee.id].sort());
    await expect(listOpenArrivals(otherAdmin)).resolves.toEqual([]);

    bindTenant(otherAdmin);
    expect(await tenantPrisma.jobsiteArrival.findMany({ where: { id: homeArrival.id } })).toEqual([]);
    bindTenant(outsider.worker);
    expect(await tenantPrisma.jobsiteArrival.findMany({ where: { id: homeArrival.id } })).toEqual([]);

    await expect(checkOutOfProject(peer.worker)).resolves.toMatchObject({ employeeId: peer.employee.id });
    expect((await getOwnOpenArrival(home.worker))?.id).toBe(homeArrival.id);
    expect(await prisma.jobsiteArrival.count({ where: { id: homeArrival.id, checkedOutAt: null } })).toBe(1);
  });
});
