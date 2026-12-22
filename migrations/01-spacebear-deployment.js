const Spacebears = artifacts.require("Spacebear");
 
module.exports = function(deployer, network, accounts) {
deployer.deploy(Spacebears, {from: accounts[0]});
}
// the deployer is meant to deploy smart contracts to the blockchain. 
// It is a part of the Truffle framework and is used to manage the deployment process of smart contracts.
//  In this case, the deployer is deploying the Spacebear contract to the blockchain.