// hardhat.config.js
import "@nomicfoundation/hardhat-toolbox";

export default {
  solidity: "0.8.20",
  networks: {
    hardhat: {
      chainId: 31337, // 👈 明确指定
    },
    localhost: {
      url: "http://127.0.0.1:8545",
      chainId: 31337, // 👈 和 hardhat 一致
    },
  },
};
