// scripts/deploy.js
import hre from "hardhat";

async function main() {
  console.log("开始部署 BookingStorage 合约...");

  // 获取合约工厂
  const BookingStorage = await hre.ethers.getContractFactory("BookingStorage");

  // 部署合约
  const bookingStorage = await BookingStorage.deploy();

  // ethers 6 里等待部署的方法是 waitForDeployment()
  await bookingStorage.waitForDeployment();

  // 输出部署地址
  console.log("✅ BookingStorage 部署完成，合约地址:", bookingStorage.target);

  // 获取部署者账户
  const [deployer] = await hre.ethers.getSigners();
  console.log("部署者账户:", deployer.address);
  // ethers 6 获取余额
  const balance = await hre.ethers.provider.getBalance(deployer.address);
  console.log("部署者账户余额:", hre.ethers.formatEther(balance), "ETH");
}

// 捕获异常
main().catch((error) => {
  console.error("部署失败:", error);
  process.exitCode = 1;
});
