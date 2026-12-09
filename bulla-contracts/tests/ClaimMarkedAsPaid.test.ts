import { BigInt, log } from "@graphprotocol/graph-ts";
import { assert, test } from "matchstick-as/assembly/index";
import { ClaimCreated as ClaimCreatedV2 } from "../generated/BullaClaimV2/BullaClaimV2";
import { getClaimMarkedAsPaidEventId } from "../src/functions/BullaClaimERC721";
import { CLAIM_STATUS_IMPAIRED, CLAIM_STATUS_PAID, CLAIM_STATUS_PENDING, CLAIM_STATUS_REPAYING, CLAIM_TYPE_INVOICE } from "../src/functions/common";
import { handleClaimCreatedV2, handleClaimImpaired, handleClaimMarkedAsPaid, handleClaimPaymentV2 } from "../src/mappings/BullaClaimERC721";
import { newClaimCreatedEventV2, newClaimImpairedEvent, newClaimMarkedAsPaidEvent, newPartialClaimPaymentEventV2 } from "./functions/BullaClaimERC721.testtools";
import { ADDRESS_1, ADDRESS_2, afterEach, ONE_ETH, setupContracts } from "./helpers";

// INVMARKPAID-07 (bulla-specs mark-invoice-paid.md): for any open V2 claim (Pending, Repaying or
// Impaired) with any amount paid so far, ClaimMarkedAsPaid makes it Paid, records the event, and
// closes it in the creditor's and debtor's claim stats.

const CLAIM_ID = "1-v2";
const CREDITOR = ADDRESS_1.toHexString(); // newClaimCreatedEventV2 invoice: sender is the creditor
const DEBTOR = ADDRESS_2.toHexString();

function assertOpenFor(creditorCount: string, debtorCount: string): void {
  assert.fieldEquals("UserClaimStats", CREDITOR, "openReceivableCount", creditorCount);
  assert.fieldEquals("UserClaimStats", DEBTOR, "openPayableCount", debtorCount);
}

// Marks the claim paid at a later block than everything before it, and checks everything
// INVMARKPAID-07 says about the result. paidAmountBefore is what the claim had paid when it was marked.
function markPaidAndAssertRecorded(claimCreatedEvent: ClaimCreatedV2, paidAmountBefore: string): void {
  const markedAsPaidEvent = newClaimMarkedAsPaidEvent(1);
  markedAsPaidEvent.block.number = claimCreatedEvent.block.number.plus(BigInt.fromI32(100));
  markedAsPaidEvent.block.timestamp = claimCreatedEvent.block.timestamp.plus(BigInt.fromI32(1000));
  markedAsPaidEvent.logIndex = BigInt.fromI32(7);
  const eventId = getClaimMarkedAsPaidEventId(markedAsPaidEvent.params.claimId, markedAsPaidEvent);

  assertOpenFor("1", "1");

  handleClaimMarkedAsPaid(markedAsPaidEvent);

  assert.fieldEquals("Claim", CLAIM_ID, "status", CLAIM_STATUS_PAID);
  assert.fieldEquals("Claim", CLAIM_ID, "lastUpdatedBlockNumber", markedAsPaidEvent.block.number.toString());
  assert.fieldEquals("Claim", CLAIM_ID, "lastUpdatedTimestamp", markedAsPaidEvent.block.timestamp.toString());
  // Marking paid moves no tokens, so the paid amount stays where it was.
  assert.fieldEquals("Claim", CLAIM_ID, "paidAmount", paidAmountBefore);

  assert.fieldEquals("ClaimMarkedAsPaidEvent", eventId, "claim", CLAIM_ID);
  assert.fieldEquals("ClaimMarkedAsPaidEvent", eventId, "eventName", "ClaimMarkedAsPaid");
  assert.fieldEquals("ClaimMarkedAsPaidEvent", eventId, "blockNumber", markedAsPaidEvent.block.number.toString());
  assert.fieldEquals("ClaimMarkedAsPaidEvent", eventId, "transactionHash", markedAsPaidEvent.transaction.hash.toHexString());
  assert.fieldEquals("ClaimMarkedAsPaidEvent", eventId, "logIndex", "7");
  assert.fieldEquals("ClaimMarkedAsPaidEvent", eventId, "timestamp", markedAsPaidEvent.block.timestamp.toString());

  assertOpenFor("0", "0");
  assert.fieldEquals("UserClaimStats", CREDITOR, "pendingReceivables", "0");
  assert.fieldEquals("UserClaimStats", DEBTOR, "pendingPayables", "0");
}

test("INVMARKPAID-07 a Pending claim with nothing paid is recorded as Paid and closed", () => {
  setupContracts();

  const claimCreatedEvent = newClaimCreatedEventV2(1, CLAIM_TYPE_INVOICE);
  handleClaimCreatedV2(claimCreatedEvent);
  assert.fieldEquals("Claim", CLAIM_ID, "status", CLAIM_STATUS_PENDING);

  markPaidAndAssertRecorded(claimCreatedEvent, "0");
  log.info("✅ INVMARKPAID-07 Pending -> Paid", []);

  afterEach();
});

test("INVMARKPAID-07 a Repaying claim keeps its partial paid amount when recorded as Paid", () => {
  setupContracts();

  const claimCreatedEvent = newClaimCreatedEventV2(1, CLAIM_TYPE_INVOICE);
  const partialPaymentEvent = newPartialClaimPaymentEventV2(claimCreatedEvent);
  partialPaymentEvent.block.number = claimCreatedEvent.block.number.plus(BigInt.fromI32(10));
  partialPaymentEvent.block.timestamp = claimCreatedEvent.block.timestamp.plus(BigInt.fromI32(100));
  handleClaimCreatedV2(claimCreatedEvent);
  handleClaimPaymentV2(partialPaymentEvent);
  assert.fieldEquals("Claim", CLAIM_ID, "status", CLAIM_STATUS_REPAYING);

  const halfPaid = BigInt.fromString(ONE_ETH).div(BigInt.fromI32(2)).toString();
  markPaidAndAssertRecorded(claimCreatedEvent, halfPaid);
  log.info("✅ INVMARKPAID-07 Repaying -> Paid", []);

  afterEach();
});

test("INVMARKPAID-07 an Impaired claim with a partial payment is recorded as Paid and closed", () => {
  setupContracts();

  const claimCreatedEvent = newClaimCreatedEventV2(1, CLAIM_TYPE_INVOICE);
  const partialPaymentEvent = newPartialClaimPaymentEventV2(claimCreatedEvent);
  partialPaymentEvent.block.number = claimCreatedEvent.block.number.plus(BigInt.fromI32(10));
  partialPaymentEvent.block.timestamp = claimCreatedEvent.block.timestamp.plus(BigInt.fromI32(100));
  const impairedEvent = newClaimImpairedEvent(1);
  impairedEvent.block.number = claimCreatedEvent.block.number.plus(BigInt.fromI32(20));
  impairedEvent.block.timestamp = claimCreatedEvent.block.timestamp.plus(BigInt.fromI32(200));
  handleClaimCreatedV2(claimCreatedEvent);
  handleClaimPaymentV2(partialPaymentEvent);
  handleClaimImpaired(impairedEvent);
  assert.fieldEquals("Claim", CLAIM_ID, "status", CLAIM_STATUS_IMPAIRED);

  const halfPaid = BigInt.fromString(ONE_ETH).div(BigInt.fromI32(2)).toString();
  markPaidAndAssertRecorded(claimCreatedEvent, halfPaid);
  log.info("✅ INVMARKPAID-07 Impaired -> Paid", []);

  afterEach();
});
