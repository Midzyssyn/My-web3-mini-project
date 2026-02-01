// SPDX-License-Identifier: MIT
pragma solidity ^0.8.0;

contract BookingStorage {

    struct Booking {
        uint256 id;         // 订单号
        uint256 spotId;     // 景点ID
        string spotName;    // 景点名称
        uint256 visitDate;  // 时间戳
        address user;       // 调用者地址
    }

    Booking[] public bookings;

    // 用来防止重复添加（根据订单号）
    mapping(uint256 => bool) public bookingExists;

    event BookingAdded(uint256 id, string spotName, uint256 visitDate, address user);

    function addBooking(
        uint256 _id,
        uint256 _spotId,
        string memory _spotName,
        uint256 _visitDate
    ) public {
        require(!bookingExists[_id], "Booking already exists");

        bookings.push(
            Booking({
                id: _id,
                spotId: _spotId,
                spotName: _spotName,
                visitDate: _visitDate,
                user: msg.sender
            })
        );

        bookingExists[_id] = true;

        emit BookingAdded(_id, _spotName, _visitDate, msg.sender);
    }

    function getAllBookings() public view returns (Booking[] memory) {
        return bookings;
    }

    function getBookingCount() public view returns (uint256) {
        return bookings.length;
    }
}
