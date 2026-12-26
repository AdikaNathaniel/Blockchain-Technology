// SPDX-License-Identifier: MIT
pragma solidity ^0.8.21;

import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {SafeMath} from "@openzeppelin/contracts/utils/math/SafeMath.sol";

/// @notice Spending limits in wei. Granting an allowance does not reserve funds.
abstract contract Allowance is Ownable {
    using SafeMath for uint256;

    mapping(address => uint256) public allowance;

    event AllowanceChanged(
        address indexed spender,
        address indexed changedBy,
        uint256 oldAmount,
        uint256 newAmount
    );

    /// @notice Increase the spender's remaining limit by the given amount.
    function addAllowance(address spender, uint256 amount) external onlyOwner {
        require(spender != address(0) && spender != address(this), "Invalid spender");
        require(amount > 0, "Amount must be positive");
        _setAllowance(spender, allowance[spender].add(amount));
    }

    function reduceAllowance(address spender, uint256 amount) external onlyOwner {
        require(amount > 0, "Amount must be positive");
        _reduceAllowance(spender, amount);
    }

    function revokeAllowance(address spender) external onlyOwner {
        _setAllowance(spender, 0);
    }

    /// @dev Owner reductions and spending use the same limit check and event.
    function _reduceAllowance(address spender, uint256 amount) internal {
        uint256 remaining = allowance[spender];
        require(remaining >= amount, "Insufficient allowance");
        _setAllowance(spender, remaining.sub(amount));
    }

    function _setAllowance(address spender, uint256 newAmount) private {
        uint256 oldAmount = allowance[spender];
        allowance[spender] = newAmount;
        emit AllowanceChanged(spender, _msgSender(), oldAmount, newAmount);
    }
}
