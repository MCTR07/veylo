import { useState } from "react";
import { validateHours } from "./workHours";

type Profile = Record<string, any>;
const device = Intl.DateTimeFormat().resolvedOptions().timeZone;
function choices() {
  const supported = Intl.supportedValuesOf?.("timeZone") || [];
  return [
    ...new Set([
      device,
      "UTC",
      "Asia/Kolkata",
      "America/New_York",
      "Europe/London",
      "Asia/Tokyo",
      ...supported,
    ]),
  ].sort();
}
export default function WorkingHours({
  profile,
  update,
}: {
  profile: Profile;
  update: (write: (b: { profile: Profile }) => void) => void;
}) {
  const [form, change] = useState<Profile>(() => ({
    start: profile.start || "09:00",
    end: profile.end || "17:00",
    planningZone: profile.planningZone || "",
    workPause: profile.workPause,
    balanceWork: !!profile.balanceWork,
  }));
  const [zones, list] = useState<string[]>([]);
  const [saved, save] = useState(false);
  function patch(changes: Profile) {
    change({ ...form, ...changes });
    save(false);
  }
  const issue = validateHours(form);
  return (
    <details className="hoursEditor">
      <summary>Work hours, time zone and workload</summary>
      <p>
        Working days come from Profile. Changing these hours also updates
        Profile. A shift can end the next day. Existing commitments stay where
        they are.
      </p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (issue) return;
          update((board) => {
            Object.assign(board.profile, form);
            if (!form.workPause) delete board.profile.workPause;
          });
          save(true);
        }}
      >
        <label>
          Work time zone
          <input
            list="work-zones"
            placeholder={device}
            maxLength={96}
            autoComplete="off"
            value={form.planningZone}
            onFocus={() => {
              if (!zones.length) list(choices());
            }}
            onChange={(e) => patch({ planningZone: e.target.value.trim() })}
          />
          <datalist id="work-zones">
            {zones.map((z) => (
              <option key={z} value={z} />
            ))}
          </datalist>
        </label>
        <small>
          Leave blank for this device ({device}). Use a region and city, such as
          Asia/Kolkata.
        </small>
        <div className="actions">
          {["start", "end"].map((key) => (
            <label key={key}>
              Shift {key}
              <input
                type="time"
                required
                value={form[key]}
                onChange={(e) => patch({ [key]: e.target.value })}
              />
            </label>
          ))}
        </div>
        <label className="choice">
          <input
            type="checkbox"
            checked={!!form.workPause}
            onChange={(e) =>
              patch({
                workPause: e.target.checked
                  ? { start: "12:00", end: "13:00" }
                  : undefined,
              })
            }
          />
          Reserve a daily break
        </label>
        {form.workPause && (
          <div className="actions">
            {["start", "end"].map((key) => (
              <label key={key}>
                Break {key}
                <input
                  type="time"
                  required
                  value={form.workPause[key]}
                  onChange={(e) =>
                    patch({
                      workPause: { ...form.workPause, [key]: e.target.value },
                    })
                  }
                />
              </label>
            ))}
          </div>
        )}
        <label className="choice">
          <input
            type="checkbox"
            checked={form.balanceWork}
            onChange={(e) => patch({ balanceWork: e.target.checked })}
          />
          Spread flexible work across available days
        </label>
        <p>
          Balancing uses estimated minutes. Tasks with deadlines keep priority.
          If spreading work would leave a task without a slot, the planner keeps
          the earliest available plan.
        </p>
        <p role="status">
          {issue ||
            (saved ? "Hours applied. Review the suggested times below." : "")}
        </p>
        <button type="submit" disabled={!!issue}>
          Save planning hours
        </button>
      </form>
    </details>
  );
}
