import { Address, BigInt, ethereum } from "@graphprotocol/graph-ts";
import { assert, test } from "matchstick-as/assembly/index";
import { BullaTagUpdated } from "../generated/BullaBanker/BullaBanker";
import { CLAIM_TYPE_INVOICE } from "../src/functions/common";
import { getInstantPaymentEventId__Bytes } from "../src/functions/BullaInstantPayment";
import { handleBullaTagUpdated as handleBullaBankerTagUpdated } from "../src/mappings/BullaBanker";
import { handleBullaBankerModuleDeploy } from "../src/mappings/BullaBankerModule";
import { handleClaimCreatedV1 } from "../src/mappings/BullaClaimERC721";
import { handlePoolCreated } from "../src/mappings/BullaFactoringFactory";
import { handleBullaTagUpdated as handleFinanceTagUpdated } from "../src/mappings/BullaFinance";
import { handleInstantPayment, handleInstantPaymentTagUpdated } from "../src/mappings/BullaInstantPayment";
import { handleBullaTagUpdated as handleFrendLendTagUpdated } from "../src/mappings/FrendLend";
import { newBullaTagUpdatedEvent } from "./functions/BullaBanker.testtools";
import { newBullaBankerModuleDeployEvent } from "./functions/BullaBankerModule.testtools";
import { newClaimCreatedEventV1 } from "./functions/BullaClaimERC721.testtools";
import { newPoolCreatedEvent } from "./functions/BullaFactoringFactory.testtools";
import { newInstantPaymentEvent, newInstantPaymentTagUpdatedEvent } from "./functions/BullaInstantPayment.testtools";
import { ADDRESS_3, afterEach, DEFAULT_ACCOUNT_TAG, MOCK_SAFE_ADDRESS, setupContracts } from "./helpers";

// A transaction sent through an ERC-4337 bundler (as sponsored Privy transactions are) has the
// bundler as its sender, so `event.transaction.from` is not the account that acted.
const BUNDLER = Address.fromString("0x4337000000000000000000000000000000004337");

const sentByBundler = (event: ethereum.Event): void => {
  event.transaction.from = BUNDLER;
};

const assertFiledUnder = (account: Address, event: ethereum.Event): void => {
  const id = account.toHexString() + "-" + event.transaction.hash.toHexString();
  assert.fieldEquals("BullaTransaction", id, "user", account.toHexString());
  assert.fieldEquals("BullaTransaction", id, "txHash", event.transaction.hash.toHexString());
};

const tagUpdatedOnV1Claim = (updatedBy: Address): BullaTagUpdated => {
  const claimCreatedEvent = newClaimCreatedEventV1(1, CLAIM_TYPE_INVOICE);
  handleClaimCreatedV1(claimCreatedEvent);

  const event = newBullaTagUpdatedEvent(claimCreatedEvent.params.tokenId, updatedBy, DEFAULT_ACCOUNT_TAG);
  event.block.number = claimCreatedEvent.block.number.plus(BigInt.fromI32(1));
  sentByBundler(event);
  return event;
};

test("DEV-3245 a BullaBanker tag update sent through a bundler is filed under updatedBy", () => {
  setupContracts();
  const event = tagUpdatedOnV1Claim(ADDRESS_3);

  handleBullaBankerTagUpdated(event);

  assertFiledUnder(ADDRESS_3, event);
  assertFiledUnder(BUNDLER, event);
  afterEach();
});

test("DEV-3245 a FrendLend tag update sent through a bundler is filed under updatedBy", () => {
  setupContracts();
  const event = tagUpdatedOnV1Claim(ADDRESS_3);

  handleFrendLendTagUpdated(event);

  assertFiledUnder(ADDRESS_3, event);
  assertFiledUnder(BUNDLER, event);
  afterEach();
});

test("DEV-3245 a BullaFinance tag update sent through a bundler is filed under updatedBy", () => {
  setupContracts();
  const event = tagUpdatedOnV1Claim(ADDRESS_3);

  handleFinanceTagUpdated(event);

  assertFiledUnder(ADDRESS_3, event);
  assertFiledUnder(BUNDLER, event);
  afterEach();
});

test("DEV-3245 an instant payment tag update sent through a bundler is filed under updatedBy", () => {
  setupContracts();
  const paymentEvent = newInstantPaymentEvent();
  handleInstantPayment(paymentEvent);

  const event = newInstantPaymentTagUpdatedEvent(getInstantPaymentEventId__Bytes(paymentEvent.transaction.hash, paymentEvent.logIndex), "new tag");
  sentByBundler(event);
  handleInstantPaymentTagUpdated(event);

  assertFiledUnder(event.params.updatedBy, event);
  assertFiledUnder(BUNDLER, event);
  afterEach();
});

test("DEV-3245 a Bulla Banker module deploy sent through a bundler is filed under the Safe and the initiator", () => {
  setupContracts();
  const event = newBullaBankerModuleDeployEvent("0.1", MOCK_SAFE_ADDRESS);
  sentByBundler(event);

  handleBullaBankerModuleDeploy(event);

  assertFiledUnder(MOCK_SAFE_ADDRESS, event);
  assertFiledUnder(event.params.initiator, event);
  assertFiledUnder(BUNDLER, event);
  afterEach();
});

test("DEV-3245 a pool created through a bundler is filed under the pool's owner", () => {
  setupContracts();
  const pool = Address.fromString("0x5050505050505050505050505050505050505050");
  const event = newPoolCreatedEvent(pool, ADDRESS_3);
  sentByBundler(event);

  handlePoolCreated(event);

  assertFiledUnder(ADDRESS_3, event);
  assertFiledUnder(BUNDLER, event);
  afterEach();
});
