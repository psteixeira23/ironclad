function handlePaymentWebhook(request) {
  const event = request.body;
  // ruleid: ironclad-finance-float-coercion
  const amount = Number(event.amount);
  // ruleid: ironclad-telemetry-sensitive-object-field
  console.info({ pixKey: event.pixKey });
  return { amount };
}

// ok: ironclad-finance-float-coercion
const timeoutSeconds = parseFloat(config.timeoutSeconds);
