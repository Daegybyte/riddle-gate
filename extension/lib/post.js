// Sends a question to an AI company and turns every failure into an Error the player can read.

/** `explain(status, reason)` may return a friendlier message than the company's own. */
export async function post({ company, url, headers, body, timeoutMs, explain }) {
  let response;
  try {
    response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...headers },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (error) {
    throw new Error(error.name === "TimeoutError"
      ? `${company} took too long to answer.`
      : `Could not reach ${company}. Check your internet connection.`);
  }
  const reply = await response.json().catch(() => ({}));
  if (response.ok) return reply;
  const reason = reply.error?.message ?? `error ${response.status}`;
  throw new Error(explain(response.status, reason) ?? `${company} said: ${reason}`);
}
