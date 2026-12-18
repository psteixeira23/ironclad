function handlePaymentWebhook(request) {
  const event = request.body;
  // ruleid: ironclad-finance-float-coercion
  const amount = Number(event.amount);
  // ruleid: ironclad-finance-float-coercion
  const cents = +request.amountCents;
  // ruleid: ironclad-finance-float-coercion
  const parsedFee = parseInt(request.feeCents, 10);
  // ruleid: ironclad-telemetry-sensitive-log-field
  console.info({ chavePix: event.pixKey });
  // ruleid: ironclad-telemetry-sensitive-log-field
  logger.warn({ metadata: { account_number: event.accountNumber } });
  // ruleid: ironclad-telemetry-sensitive-log-field
  console.log('payment rejected', { phone: event.phone });

  const spreadFields = { agencia: event.branch };
  const spreadAlias = spreadFields;
  // ruleid: ironclad-telemetry-sensitive-log-spread
  logger.error('payment failed', { ...spreadAlias });

  const cpf = event.cpf;
  // ruleid: ironclad-telemetry-sensitive-log-interpolation
  console.info('request rejected', `cpf=${cpf}`);
  return { amount, cents, parsedFee };
}

// ok: ironclad-finance-float-coercion
const timeoutSeconds = parseFloat(config.timeoutSeconds);
// ok: ironclad-finance-float-coercion
const retryCount = Number(config.retryCount);
// ok: ironclad-finance-float-coercion
const formattedCurrency = parseInt(config.displayPrecision, 10);
// ruleid: ironclad-finance-float-coercion
const amountFromPortuguesePayload = Number(payload.valor);
// ruleid: ironclad-finance-float-coercion
const balanceFromPortuguesePayload = parseFloat(payload.saldo);
// ruleid: ironclad-finance-float-coercion
const priceFromPortuguesePayload = +payload.preco;
// ruleid: ironclad-finance-float-coercion
const feeFromPortuguesePayload = parseInt(payload.taxa, 10);

// ok: ironclad-telemetry-sensitive-log-field
// ok: ironclad-telemetry-sensitive-log-spread
// ok: ironclad-telemetry-sensitive-log-interpolation
logger.info({ correlationId: request.correlationId, aggregateAmountCents: totals.amountCents });
// ok: ironclad-telemetry-sensitive-log-field
logger.info({ correlationId: request.correlationId, amount_cents: totals.amountCents });
const allowedFields = { correlationId: request.correlationId, outcomeCount: totals.count };
// ok: ironclad-telemetry-sensitive-log-spread
logger.info({ ...allowedFields });
const paymentTokenCount = metrics.paymentTokenCount;
// ok: ironclad-telemetry-sensitive-log-interpolation
logger.info(`aggregate payment token count=${paymentTokenCount}`);
