const SEMAPHORE_API_URL = "https://api.semaphore.co/api/v4/messages";

export async function sendSMS(
  to: string,
  message: string
): Promise<{ success: boolean; error?: string }> {
  const apiKey = process.env.SEMAPHORE_API_KEY;
  if (!apiKey) {
    console.warn("[SMS] SEMAPHORE_API_KEY not configured, skipping SMS");
    return { success: false, error: "SMS not configured" };
  }

  const senderName = process.env.SEMAPHORE_SENDER_NAME || "Woodwards";

  // Normalize PH phone number
  let phone = to.replace(/[^0-9+]/g, "");
  if (phone.startsWith("0")) {
    phone = "63" + phone.slice(1);
  }
  if (!phone.startsWith("63") && !phone.startsWith("+63")) {
    phone = "63" + phone;
  }
  phone = phone.replace("+", "");

  try {
    const res = await fetch(SEMAPHORE_API_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        apikey: apiKey,
        number: phone,
        message,
        sendername: senderName,
      }),
    });

    if (!res.ok) {
      const text = await res.text();
      console.error("[SMS] Failed:", text);
      return { success: false, error: text };
    }

    return { success: true };
  } catch (error) {
    const msg = error instanceof Error ? error.message : "SMS send failed";
    console.error("[SMS] Error:", msg);
    return { success: false, error: msg };
  }
}
