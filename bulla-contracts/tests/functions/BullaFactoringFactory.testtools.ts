import { Address, ethereum } from "@graphprotocol/graph-ts";
import { newMockEvent } from "matchstick-as";
import { PoolCreated } from "../../generated/BullaFactoringFactoryV2_1/BullaFactoringFactoryV2_1";
import {
  MOCK_DEPOSIT_PERMISSIONS_ADDRESS,
  MOCK_FACTORING_PERMISSIONS_ADDRESS,
  MOCK_REDEEM_PERMISSIONS_ADDRESS,
  MOCK_WETH_ADDRESS,
  toEthAddress,
  toEthString,
} from "../helpers";

export const newPoolCreatedEvent = (pool: Address, owner: Address): PoolCreated => {
  const event: PoolCreated = changetype<PoolCreated>(newMockEvent());
  event.parameters = [
    new ethereum.EventParam("pool", toEthAddress(pool)),
    new ethereum.EventParam("owner", toEthAddress(owner)),
    new ethereum.EventParam("asset", toEthAddress(MOCK_WETH_ADDRESS)),
    new ethereum.EventParam("poolName", toEthString("Test Pool")),
    new ethereum.EventParam("tokenName", toEthString("Test Pool Token")),
    new ethereum.EventParam("tokenSymbol", toEthString("TPT")),
    new ethereum.EventParam("depositPermissions", toEthAddress(MOCK_DEPOSIT_PERMISSIONS_ADDRESS)),
    new ethereum.EventParam("redeemPermissions", toEthAddress(MOCK_REDEEM_PERMISSIONS_ADDRESS)),
    new ethereum.EventParam("factoringPermissions", toEthAddress(MOCK_FACTORING_PERMISSIONS_ADDRESS)),
  ];

  return event;
};
