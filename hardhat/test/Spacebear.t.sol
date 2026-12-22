// SPDX-License-Identifier: MIT
pragma solidity ^0.8.17;

import {Spacebear} from "../contracts/Spacebear.sol";

contract SpacebearTest {
    function testMintCreditsRecipient() public {
        Spacebear spacebear = new Spacebear();
        address recipient = address(0xBEEF);

        spacebear.safeMint(recipient, "spacebear_1.json");

        require(spacebear.ownerOf(0) == recipient, "Wrong owner for token 0");
        require(spacebear.balanceOf(recipient) == 1, "Expected one NFT");
    }
}
