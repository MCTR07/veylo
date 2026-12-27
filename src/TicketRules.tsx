import { slaOptions, validHours, validSlaRules } from "./ticketSla";
type Item = Record<string, any>;

export default function TicketRules({
  b,
  update,
}: {
  b: Item;
  update: (fn: (next: Item) => void, capacity?: boolean) => void;
}) {
  return (
    <details>
      <summary>Ticket SLA rules</summary>
      <p>
        Set a time limit for new tickets. The shorter matching rule wins. A
        deadline you enter on a ticket overrides these rules. Earlier tickets
        keep their deadlines, even when reopened.
      </p>
      <form
        key={JSON.stringify([b.slaHours, b.slaRules])}
        onSubmit={(event) => {
          event.preventDefault();
          const fields = new FormData(event.currentTarget);
          const hours = Number(fields.get("default"));
          const rules = Object.fromEntries(
            Object.keys(slaOptions)
              .filter((k) => fields.get(k))
              .map((k) => [k, Number(fields.get(k))]),
          );
          if (!validHours(hours) || !validSlaRules(rules)) return;
          update((next) => {
            next.slaHours = hours;
            next.slaRules = rules;
          }, true);
        }}
      >
        <label>
          Default SLA hours for new tickets
          <input
            type="number"
            min="1"
            max="8760"
            name="default"
            defaultValue={b.slaHours || ""}
            placeholder="No default"
          />
        </label>
        <p>
          Overrides use elapsed minutes, including weekends. Leave a rule blank
          to ignore it.
        </p>
        <div className="slaRules">
          {Object.entries(slaOptions).map(([key, label]) => (
            <label key={key}>
              {label} minutes
              <input
                type="number"
                min="1"
                max="525600"
                name={key}
                defaultValue={b.slaRules?.[key] ?? ""}
                placeholder="No override"
              />
            </label>
          ))}
        </div>
        <div className="actions">
          <button type="submit">Save SLA rules</button>
          <button type="reset">Cancel edits</button>
        </div>
      </form>
    </details>
  );
}
