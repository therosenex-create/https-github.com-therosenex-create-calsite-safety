import { describe, expect, it } from "vitest";
import { prisma, bindTenant, tenantPrisma } from "../src/lib/db";
import {
  checkInToProject,
  checkOutOfProject,
  getOwnOpenArrival,
  csvCell,
  exportArrivalCsv,
  listOpenArrivals,
  listOpenArrivalsByProject,
  listOwnArrivals,
  missedCheckout,
} from "../src/lib/services/arrivals";
import { createEmployee, createProject } from "../src/lib/services/work";
import { addWorker, createCompany, projectInput } from "./helpers";
import { localDateRangeUtc } from "../src/lib/time";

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

  it("groups the manager headcount by project and flags a missed check-out", async () => {
    const admin = await createCompany("Headcount Co");
    const first = await workerWithEmployee(admin, `count-a-${Date.now()}@example.test`);
    const second = await workerWithEmployee(admin, `count-b-${Date.now()}@example.test`);
    const yard = await createProject(admin, projectInput({ name: "North Yard" }));
    const shop = await createProject(admin, projectInput({ name: "Shop" }));
    await checkInToProject(first.worker, { projectId: yard.id });
    await checkInToProject(second.worker, { projectId: shop.id });

    const groups = await listOpenArrivalsByProject(admin);
    expect(groups.map((group) => [group.projectName, group.count])).toEqual([
      ["North Yard", 1],
      ["Shop", 1],
    ]);

    const open = await prisma.jobsiteArrival.findFirstOrThrow({ where: { employeeId: first.employee.id, checkedOutAt: null } });
    const yesterday = new Date(Date.now() - 26 * 60 * 60 * 1000);
    await prisma.jobsiteArrival.update({ where: { id: open.id }, data: { checkedInAt: yesterday } });
    expect(missedCheckout(yesterday, null, "America/Los_Angeles")).toBe(true);
    expect(missedCheckout(new Date(), null, "America/Los_Angeles")).toBe(false);
    const flagged = await listOpenArrivalsByProject(admin);
    expect(flagged.find((group) => group.projectName === "North Yard")?.missedCount).toBe(1);
    expect(await prisma.jobsiteArrival.count({ where: { id: open.id, checkedOutAt: null } })).toBe(1);
  });

  it("exports only the manager's company arrivals and escapes spreadsheet formulas", async () => {
    const admin = await createCompany("Export Co");
    const other = await createCompany("Export Other");
    const worker = await workerWithEmployee(admin, `export-${Date.now()}@example.test`);
    await prisma.employee.update({
      where: { id: worker.employee.id },
      data: { firstName: "=Wes", lastName: "Worker" },
    });
    const project = await createProject(admin, projectInput({ name: "Export Yard" }));
    const otherProject = await createProject(other, projectInput({ name: "Other Yard" }));
    await checkInToProject(worker.worker, { projectId: project.id, latitude: "37.8", longitude: "-122.2", locationAccuracyM: "5" });
    const today = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    const from = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    const range = localDateRangeUtc(from, today, "America/Los_Angeles");
    expect(range.start.getTime()).toBeLessThan(range.end.getTime());

    await expect(exportArrivalCsv(worker.worker, { projectId: project.id, from, to: today })).rejects.toMatchObject({ code: "forbidden" });
    await expect(listOpenArrivalsByProject(worker.worker)).rejects.toMatchObject({ code: "forbidden" });
    await expect(exportArrivalCsv(other, { projectId: project.id, from, to: today })).rejects.toMatchObject({ code: "not_found" });
    await expect(exportArrivalCsv(admin, { projectId: otherProject.id, from, to: today })).rejects.toMatchObject({ code: "not_found" });

    const csv = await exportArrivalCsv(admin, { projectId: project.id, from, to: today });
    expect(csv).toContain(csvCell("=Wes Worker"));
    expect(csv).toContain('"\'=Wes Worker"');
    expect(csv).toContain('"yes"');
    expect(csv).not.toContain("37.8");
    expect(csv).not.toContain("-122.2");
    const outside = await exportArrivalCsv(admin, { projectId: project.id, from: "2020-01-01", to: "2020-01-02" });
    expect(outside).not.toContain("Export Yard");
    expect(csvCell("+1")).toBe('"\'+1"');
    expect(csvCell("-1")).toBe('"\'-1"');
    expect(csvCell("@cmd")).toBe('"\'@cmd"');
  });
});
