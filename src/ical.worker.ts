import { readICS } from "./exchange";
self.onmessage = ({ data }) => {
  try {
    self.postMessage({ rows: readICS(data) });
  } catch {
    self.postMessage({ error: true });
  }
};
