function handlePaymentWebhook(request) {
  const event = request.body;
  // ruleid: ironclad-finance-float-coercion
  const amount = Number(event.amount);
  // ruleid: ironclad-finance-float-coercion
  const cents = +request.amountCents;
  // ruleid: ironclad-finance-float-coercion
  const parsedFee = parseInt(request.feeCents, 10);
  // ruleid: ironclad-telemetry-sensitive-object-field
  console.info({ pixKey: event.pixKey });
  return { amount, cents, parsedFee };
}

// ok: ironclad-finance-float-coercion
const timeoutSeconds = parseFloat(config.timeoutSeconds);
// ok: ironclad-finance-float-coercion
const retryCount = Number(config.retryCount);
// ok: ironclad-finance-float-coercion
const formattedCurrency = parseInt(config.displayPrecision, 10);
