import Link from "next/link";
import { ActionForm } from "@/components/action-form";
import { EnumOptions, PageHeader, SelectField, TextArea, TextField } from "@/components/fields";
import { can } from "@/lib/authz";
import { legacyNonSafetyFeaturesEnabled } from "@/lib/feature-flags";
import { t } from "@/lib/i18n";
import { getActor, getLocale } from "@/lib/session";
import { accountDeletionState, getOrganization, listMembers, rolesFor } from "@/lib/services/accounts";
import { STATE_PACK_CHOICES, packStatus } from "@/lib/regulatory-packs";
import { adminResetLinkAction, deleteAccountAction, emrStatisticAction, inviteAction, licenseCheckAction, passwordAction, revokeSelfAction, roleAction, updateOrgAction } from "@/server/actions";

const checks = ["VERIFICATION_REQUIRED", "LOOKUP_FAILED", "MANUALLY_RECORDED", "STALE", "EXPIRED", "SUSPENDED", "INACTIVE", "CANCELED"] as const;

export default async function SettingsPage() {
  const [actor, locale] = await Promise.all([getActor(), getLocale()]);
  const [{ organization, checks: history }, members, deletion] = await Promise.all([
    getOrganization(actor),
    listMembers(actor),
    accountDeletionState(actor.userId),
  ]);
  const admin = actor.role === "ADMIN";
  const companyView = actor.role === "ADMIN" || actor.role === "SAFETY_MANAGER";
  const inviteRoles = rolesFor(actor.orgKind);
  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={t(locale, actor.role === "WORKER" ? "nav.settings" : "nav.admin")}
        title={t(locale, actor.orgKind === "AGENCY" ? "agency.settings" : actor.role === "WORKER" ? "nav.settings" : "nav.admin")}
      />
      {companyView ? (
      <p className="text-sm">
        <Link className="underline" href="/app/audit">{t(locale, "nav.audit")}</Link>
        {legacyNonSafetyFeaturesEnabled() ? (
          <>
            {" · "}
            <Link className="underline" href="/app/licensing">{t(locale, "nav.licensing")}</Link>
          </>
        ) : null}
        {" · "}
        <Link className="underline" href="/install">{t(locale, "nav.install")}</Link>
      </p>
      ) : null}
      <section className="card">
        <h2 className="font-serif text-2xl">{t(locale, "section.account")}</h2>
        <p className="text-sm">{actor.name} · {actor.email} · {t(locale, `enum.MembershipRole.${actor.role}`)}</p>
        <div className="mt-4">
          <ActionForm action={passwordAction} submitLabel={t(locale, "actions.setPassword")}>
            <TextField label={t(locale, "fields.currentPassword")} name="currentPassword" type="password" required />
            <TextField label={t(locale, "fields.password")} name="password" type="password" required hint={t(locale, "hints.password")} />
            <TextField label={t(locale, "fields.confirmPassword")} name="confirmPassword" type="password" required />
          </ActionForm>
          <form className="mt-4" action={revokeSelfAction}>
            <button className="btn-secondary" type="submit">{t(locale, "actions.revoke")}</button>
          </form>
        </div>
        <div className="mt-8 border-t border-line pt-4">
          <h3 className="font-semibold">{t(locale, "account.delete")}</h3>
          <p className="hint">{t(locale, "account.deleteHint")}</p>
          {deletion.lastAdmin ? <p className="note mt-2">{t(locale, "account.lastAdmin")}</p> : null}
          <p className="mt-2 text-sm">
            <Link className="underline" href="/privacy#deletion">{t(locale, "privacy.title")}</Link>
          </p>
          <div className="mt-3">
            <ActionForm action={deleteAccountAction} submitLabel={t(locale, "account.delete")} variant="amber">
              <TextField id="field-delete-current-password" label={t(locale, "fields.currentPassword")} name="currentPassword" type="password" autoComplete="current-password" required />
              {deletion.billableSoleMember ? (
                <TextField label={t(locale, "account.workspaceField")} name="confirmWorkspace" autoComplete="off" required hint={t(locale, "account.workspaceHint")} />
              ) : null}
              <label className="flex min-h-11 items-start gap-3 text-sm">
                <input className="mt-1" type="checkbox" name="confirmDeletion" value="yes" required />
                <span>{t(locale, "account.confirm")}</span>
              </label>
            </ActionForm>
          </div>
        </div>
      </section>
      {companyView ? (
      <>
      {actor.orgKind === "CONTRACTOR" ? (
        <section className="card">
          <h2 className="font-serif text-2xl">{t(locale, "safety.emrTitle")}</h2>
          <p className="hint mt-2">{t(locale, "safety.emrHint")}</p>
          <p className="mt-3 text-sm">
            {organization.emrRate !== null ? organization.emrRate.toFixed(2) : "—"}
            {organization.emrYear ? ` (${organization.emrYear})` : ""}
          </p>
          {can(actor, "write_operations") ? (
            <div className="mt-4">
              <ActionForm action={emrStatisticAction} submitLabel={t(locale, "actions.save")}>
                <TextField label={t(locale, "fields.emrRate")} name="emrRate" defaultValue={organization.emrRate !== null ? String(organization.emrRate) : ""} hint="0.85" />
                <TextField label={t(locale, "fields.emrYear")} name="emrYear" defaultValue={organization.emrYear ? String(organization.emrYear) : ""} />
              </ActionForm>
            </div>
          ) : null}
        </section>
      ) : null}
      <section className="card">
        <h2 className="font-serif text-2xl">{t(locale, "section.license")}</h2>
        <p className="note mt-2">{t(locale, "common.notLive")}</p>
        <p className="mt-3 text-sm">CSLB {organization.cslbLicenseNumber ?? "—"} · {t(locale, `enum.VerificationStatus.${organization.cslbVerificationStatus}`)}</p>
        <p className="text-sm">DIR {organization.dirRegistrationNumber ?? "—"} · {t(locale, `enum.VerificationStatus.${organization.dirVerificationStatus}`)}</p>
        <ul className="mt-3 space-y-2 text-sm">
          {history.map((check) => (
            <li key={check.id}>{check.kind}: {t(locale, `enum.VerificationStatus.${check.status}`)} — {check.note}</li>
          ))}
        </ul>
        {admin ? (
          <div className="mt-4">
            <ActionForm action={updateOrgAction} submitLabel={t(locale, "actions.save")}>
              <TextField label={t(locale, "fields.companyName")} name="name" required defaultValue={organization.name} />
              <TextField label={t(locale, "fields.legalName")} name="legalName" defaultValue={organization.legalName} />
              <TextField label={t(locale, "fields.dba")} name="dba" defaultValue={organization.dba} />
              <TextField label={t(locale, "fields.mailingCity")} name="mailingCity" defaultValue={organization.mailingCity} />
              <TextField label={t(locale, "fields.mailingState")} name="mailingState" defaultValue={organization.mailingState} />
              <TextField label={t(locale, "fields.cslbLicenseNumber")} name="cslbLicenseNumber" defaultValue={organization.cslbLicenseNumber} />
              <TextField label={t(locale, "fields.cslbClassification")} name="cslbClassification" defaultValue={organization.cslbClassification} />
              <TextField label={t(locale, "fields.dirRegistrationNumber")} name="dirRegistrationNumber" defaultValue={organization.dirRegistrationNumber} />
              <SelectField label={t(locale, "pack.choose")} name="regulatoryPackCode" defaultValue={organization.regulatoryPackCode ?? ""}>
                {STATE_PACK_CHOICES.map((item) => (
                  <option key={item.code || "none"} value={item.code}>{locale === "es" ? item.nameEs : item.nameEn}</option>
                ))}
              </SelectField>
              {packStatus(organization.regulatoryPackCode) !== "CONFIGURED" ? (
                <p className="note">{organization.regulatoryPackCode ? t(locale, "pack.unconfigured") : t(locale, "pack.none")}</p>
              ) : (
                <p className="note">{t(locale, "pack.california")}</p>
              )}
            </ActionForm>
            <div className="mt-6">
              <ActionForm action={licenseCheckAction} submitLabel={t(locale, "actions.recordCheck")}>
                <SelectField label={t(locale, "fields.kind")} name="kind" defaultValue="CSLB">
                  <option value="CSLB">CSLB</option>
                  <option value="DIR_PWCR">DIR</option>
                </SelectField>
                <SelectField label={t(locale, "fields.status")} name="status" defaultValue="VERIFICATION_REQUIRED">
                  <EnumOptions locale={locale} group="VerificationStatus" values={checks} />
                </SelectField>
                <TextArea label={t(locale, "fields.note")} name="note" required hint={t(locale, "common.notLive")} />
              </ActionForm>
            </div>
          </div>
        ) : null}
      </section>
      <section className="card">
        <h2 className="font-serif text-2xl">{t(locale, "section.members")}</h2>
        <p className="hint">{t(locale, "common.noEmailDelivery")}</p>
        {admin ? <p className="hint mt-1">{t(locale, "auth.adminResetHint")}</p> : null}
        <ul className="mt-3 space-y-3 text-sm">
          {members.map((member) => (
            <li key={member.id} className="flex flex-wrap items-center justify-between gap-2">
              <span>{member.user.name} · {member.user.email}</span>
              {admin ? (
                <form action={roleAction.bind(null, member.id)} className="flex gap-2">
                  <select className="input mt-0" name="role" defaultValue={member.role}>
                    <EnumOptions locale={locale} group="MembershipRole" values={rolesFor(actor.orgKind, member.role)} />
                  </select>
                  <button className="btn-secondary" type="submit">{t(locale, "actions.save")}</button>
                </form>
              ) : (
                <span>{t(locale, `enum.MembershipRole.${member.role}`)}</span>
              )}
              {admin && member.userId !== actor.userId ? (
                <div className="w-full break-all">
                  <ActionForm action={adminResetLinkAction.bind(null, member.userId)} submitLabel={t(locale, "auth.adminResetLink")} secondary>
                    {null}
                  </ActionForm>
                </div>
              ) : null}
            </li>
          ))}
        </ul>
        {admin ? (
          <div className="mt-4">
            <ActionForm action={inviteAction} submitLabel={t(locale, "actions.invite")}>
              <TextField label={t(locale, "fields.name")} name="name" required />
              <TextField label={t(locale, "fields.email")} name="email" type="email" required />
              <TextField label={t(locale, "fields.password")} name="password" type="password" required hint={t(locale, "hints.password")} />
              <SelectField label={t(locale, "fields.role")} name="role" defaultValue={actor.orgKind === "AGENCY" ? "ORG_REVIEWER" : "WORKER"}>
                <EnumOptions locale={locale} group="MembershipRole" values={inviteRoles} />
              </SelectField>
            </ActionForm>
          </div>
        ) : null}
      </section>
      </>
      ) : null}
    </div>
  );
}
