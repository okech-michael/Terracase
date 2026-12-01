import { getApiHealth } from "@/lib/api";

export default async function ApiHealthPage() {
  let health: { status: string; service: string } | null = null;
  let error: string | null = null;

  try {
    health = await getApiHealth();
  } catch (caught) {
    error = caught instanceof Error ? caught.message : "Unable to reach the API";
  }

  return (
    <main style={{ padding: 40 }}>
      <h1 style={{ fontSize: 24, marginTop: 0 }}>API connection</h1>
      {health ? (
        <p>{health.service}: {health.status}</p>
      ) : (
        <p role="alert">{error}</p>
      )}
    </main>
  );
}
