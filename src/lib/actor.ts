import type { MembershipRole, Organization, OrgKind, Subscription } from "@prisma/client";
import { accessFor, type Access } from "./billing/entitlements";

export type Actor = {
  userId: string;
  organizationId: string;
  role: MembershipRole;
  email: string;
  name: string;
  organizationName: string;
  isDemonstration: boolean;
  orgKind: OrgKind;
  access: Access;
};

export function buildActor(input: {
  user: { id: string; email: string; name: string };
  role: MembershipRole;
  organization: Pick<Organization, "id" | "name" | "isDemonstration" | "kind">;
  subscription: Subscription | null;
  now?: Date;
}): Actor {
  return {
    userId: input.user.id,
    organizationId: input.organization.id,
    role: input.role,
    email: input.user.email,
    name: input.user.name,
    organizationName: input.organization.name,
    isDemonstration: input.organization.isDemonstration,
    orgKind: input.organization.kind,
    access: accessFor(input.subscription, input.organization.kind, { now: input.now }),
  };
}
