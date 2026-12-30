import { CaseChat } from "@/components/CaseChat";
import { CasePlanForm } from "@/components/CasePlanForm";
import { CasePlanView } from "@/components/CasePlanView";
import { HearingSender } from "@/components/HearingSender";
import { FilterTabs } from "@/components/ui/kit";
import { ACTIVE_STATUSES } from "@/lib/caseFormat";

// The right-hand side of Manage Cases / My Cases. Segmented tabs over one permanent panel:
//   Chat          — always there (even on a pending request), disabled until a case is picked
//   Case Plan     — advocate: build + send it · client: the plan they received
//   Hearing Date  — advocate only: send a hearing date on its own
// No popups. The chat stays mounted while you look at another tab, so a half-typed message survives.
export function CasePanel({ caseItem, role, tab, onTabChange }) {
  const accepted = !!caseItem && ACTIVE_STATUSES.includes(caseItem.status);
  const planVisible = accepted || caseItem?.status === "closed";

  const tabs = [{ key: "chat", label: "Chat" }];
  if (role === "advocate" && accepted) {
    tabs.push({ key: "plan", label: "Case Plan" }, { key: "hearing", label: "Hearing Date" });
  } else if (role === "user" && planVisible) {
    tabs.push({ key: "plan", label: "Case Plan" });
  }

  // If the selected case can't show the requested tab (e.g. it was just closed), fall back to chat.
  const active = tabs.some((t) => t.key === tab) ? tab : "chat";
  const partyName = role === "advocate" ? caseItem?.user_name : caseItem?.advocate_name;

  return (
    <div className="min-w-0">
      <FilterTabs tabs={tabs} value={active} onChange={onTabChange} label="Case panel" />

      <div className="mt-4">
        <div className={active === "chat" ? "" : "hidden"}>
          <CaseChat
            caseId={caseItem?.id || null}
            title={caseItem ? `${partyName} · ${caseItem.title}` : ""}
            disabled={!caseItem}
          />
        </div>

        {active === "plan" &&
          caseItem &&
          (role === "advocate" ? (
            <CasePlanForm key={caseItem.id} caseId={caseItem.id} clientName={caseItem.user_name} />
          ) : (
            <CasePlanView key={caseItem.id} caseId={caseItem.id} advocateName={caseItem.advocate_name} />
          ))}

        {active === "hearing" && caseItem && (
          <HearingSender key={caseItem.id} caseId={caseItem.id} clientName={caseItem.user_name} />
        )}
      </div>
    </div>
  );
}
