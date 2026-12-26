import {
  CalendarDays,
  CalendarRange,
  CheckSquare,
  ListTodo,
  Columns3,
  Inbox,
  Mail,
  Cloud,
  Folder,
} from "lucide-react";
import type { Service } from "./providers";

const descriptions = {
  "Google Calendar": [
    CalendarDays,
    "Import dated events, Meet links and organizer names.",
  ],
  "Outlook Calendar": [
    CalendarRange,
    "Import events with their times, organizers and Teams links.",
  ],
  "Google Tasks": [
    ListTodo,
    "Review open tasks, scheduled dates and deadlines. Refresh to review completion and removal of linked tasks.",
  ],
  "Microsoft To Do": [
    CheckSquare,
    "Review open tasks, deadlines and changes to linked task completion across your lists.",
  ],
  Planner: [
    Columns3,
    "Review your assigned Microsoft Planner tasks and due dates, where allowed by your organization.",
  ],
  Gmail: [
    Mail,
    "Read up to 50 email subject lines to turn into tasks. Message bodies stay in Gmail.",
  ],
  "Outlook Mail": [
    Inbox,
    "Turn selected message subjects into tasks. VEYLO requests basic mail details only.",
  ],
  OneDrive: [
    Cloud,
    "Create tasks with links to files and folders at the top of your drive. File contents stay in OneDrive.",
  ],
  "Google Drive": [
    Folder,
    "Pick file names and links. Opening a link still requires access to the file.",
  ],
} as const;

export function SourceInfo({
  service,
  health,
  last,
}: {
  service: Service;
  health: string;
  last?: number;
}) {
  const [Icon, description] = descriptions[service];
  return (
    <div className="sourceInfo">
      <Icon aria-hidden="true" size={23} />
      <div>
        <strong>{service}</strong>
        <span role="status">{health}</span>
        <p>{description}</p>
        {last && <p>Last saved import · {new Date(last).toLocaleString()}</p>}
      </div>
    </div>
  );
}
