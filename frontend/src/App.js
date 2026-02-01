import { useEffect, useState } from 'react';
import { ethers } from 'ethers';
import BookingStorage from './artifacts/contracts/BookingStorage.sol/BookingStorage.json';
import './App.css';
import { request, loginWeb } from './utils/request';
import { getToken } from './utils/auth';

const CONTRACT_ADDRESS = '0x5FbDB2315678afecb367f032d93F642f64180aa3';
const CONTRACT_ABI = BookingStorage.abi;

function App() {
  const [readonly, setReadonly] = useState(false);
  const [provider, setProvider] = useState(null);
  const [signer, setSigner] = useState(null);
  const [account, setAccount] = useState('');
  const [balance, setBalance] = useState('');
  const [connected, setConnected] = useState(false);
  const [blockNumber, setBlockNumber] = useState(0);
  const [gasPrice, setGasPrice] = useState(0);

  const [fetchedBookings, setFetchedBookings] = useState([]); // 待上链
  const [bookings, setBookings] = useState([]); // 已上链
  const [spotMap, setSpotMap] = useState({});

  /* ================= 短地址显示 ================= */
  const shortAddress = (addr) => {
    if (!addr) return '';
    return addr.slice(0, 6) + '...' + addr.slice(-4);
  };

  /* ================= 初始化 ================= */
useEffect(() => {
  const init = async () => {
    const params = new URLSearchParams(window.location.search);
    const isReadonly = params.get('mode') === 'readonly';
    setReadonly(isReadonly);

    try {
      await loginWeb();
      await fetchSpotList();
    } catch (e) {
      console.error('[App] 初始化失败:', e);
    }

    let _provider;
    if (window.ethereum) {
      _provider = new ethers.providers.Web3Provider(window.ethereum);
    } else {
      // 只读模式也可以用 JsonRpcProvider 指向本地或测试网络
      _provider = new ethers.providers.JsonRpcProvider('http://127.0.0.1:8545');
    }

    setProvider(_provider);

    const network = await _provider.getNetwork();
    setBlockNumber(await _provider.getBlockNumber());
    const gas = await _provider.getGasPrice();
    setGasPrice(Math.trunc(ethers.utils.formatUnits(gas, 'gwei')));

    // 普通模式拉待上链列表
    if (!isReadonly) {
      await fetchBookings(_provider);
    } else {
      // 只读模式也拉待上链，但不传 signer，不会上链
      await fetchBookings(_provider);
    }

    // 普通/只读模式都拉已上链
    await fetchChainBookings(_provider);
  };

  init();
}, []);


  /* ================= 连接钱包 ================= */
  const connectWallet = async () => {
    if (!provider) return;
    await provider.send('eth_requestAccounts', []);
    const _signer = provider.getSigner();
    const _account = await _signer.getAddress();
    const _balance = await provider.getBalance(_account);

    setSigner(_signer);
    setAccount(_account);
    setBalance(ethers.utils.formatEther(_balance));
    setConnected(true);
  };

  /* ================= 拉取景点列表 ================= */
  const fetchSpotList = async () => {
    try {
      const data = await request({ url: '/system/spot/list', method: 'GET' });
      if (!data.rows) return;
      const map = {};
      data.rows.forEach(s => map[s.id] = s.name);
      setSpotMap(map);
    } catch (err) {
      console.error('拉取景点列表异常:', err);
    }
  };

  /* ================= 拉取待上链订单 ================= */
  const fetchBookings = async (_provider) => {
    try {
      const data = await request({ url: '/system/reservation/list', method: 'GET' });
      if (!data.rows) return;

      const contract = new ethers.Contract(CONTRACT_ADDRESS, CONTRACT_ABI, _provider);

      const rowsWithChainCheck = await Promise.all(
        data.rows
          .filter(b => b.status === 1) // 只保留有效
          .map(async b => {
            const exists = await contract.bookingExists(b.id);
            return { ...b, isOnChain: exists };
          })
      );

      const notOnChain = rowsWithChainCheck.filter(b => !b.isOnChain);
      setFetchedBookings(notOnChain);
    } catch (err) {
      console.error('拉取预约异常:', err);
    }
  };

  /* ================= 拉取已上链列表 ================= */
  const fetchChainBookings = async (_provider) => {
    try {
      const contract = new ethers.Contract(CONTRACT_ADDRESS, CONTRACT_ABI, _provider);
      const all = await contract.getAllBookings();

      // all 里每条是 {id, spotId, spotName, visitDate, user, txHash, blockNumber, timestamp}
      setBookings(all);
    } catch (err) {
      console.error('拉取链上预约异常:', err);
    }
  };

  /* ================= 上链操作 ================= */
  const submitBookingsToChain = async () => {
    if (readonly) return alert('只读模式无法上链');
    if (!signer) return alert('请先连接钱包');
    if (fetchedBookings.length === 0) return alert('没有可上链的预约');

    const contract = new ethers.Contract(CONTRACT_ADDRESS, CONTRACT_ABI, signer);

    for (const b of fetchedBookings) {
      try {
        const spotName = spotMap[b.spotId] || '未知景点';
        const tx = await contract.addBooking(
          b.id,
          b.spotId,
          spotName,
          Math.floor(new Date(b.visitDate).getTime() / 1000)
        );
        const receipt = await tx.wait();
        console.log(`订单 ${b.id} 上链成功`, receipt.transactionHash);
      } catch (err) {
        console.error(`订单 ${b.id} 上链失败:`, err.reason || err.message);
      }
    }

    // 刷新列表
    await fetchBookings(provider);
    await fetchChainBookings(provider);
  };

  return (
    <div className="layout">
      <header className="navbar">
        <div className="container">
          <div className="logo">红色文旅 · 上链存证</div>
          {!readonly && (connected ? (
            <div>
              <label>{Number(balance).toFixed(4)} ETH</label>
              <button className="account-button">{shortAddress(account)}</button>
            </div>
          ) : (
            <button className="connect-button" onClick={connectWallet}>连接钱包</button>
          ))}
          {readonly && <span style={{ color: '#888' }}>只读模式</span>}
        </div>
      </header>

      <section className="cards">
        {/* 待上链 */}
        <div className="card">
          <h2>📌 待上链预约</h2>
          {fetchedBookings.length > 0 ? (
            <div style={{ marginTop: 10 }}>
              <div style={{ display: 'flex', fontWeight: 'bold', borderBottom: '2px solid #333', paddingBottom: 4 }}>
                <div style={{ width: 80 }}>订单号</div>
                <div style={{ width: 120 }}>景点名称</div>
                <div style={{ width: 80 }}>预约人数</div>
                <div style={{ width: 100 }}>预约状态</div>
                <div style={{ width: 120 }}>访问日期</div>
              </div>

              {fetchedBookings.map(b => (
                <div key={b.id} style={{ display: 'flex', borderBottom: '1px solid #ddd', padding: '4px 0' }}>
                  <div style={{ width: 80 }}>{b.id}</div>
                  <div style={{ width: 120 }}>{spotMap[b.spotId]}</div>
                  <div style={{ width: 80 }}>{b.visitorCount}</div>
                  <div style={{ width: 100 }}>已预约</div>
                  <div style={{ width: 120 }}>{new Date(b.visitDate).toLocaleDateString()}</div>
                </div>
              ))}

              {!readonly && (
                <button style={{ marginTop: 12 }} onClick={submitBookingsToChain}>✅ 确认上链</button>
              )}
            </div>
          ) : <p style={{ color: '#999', marginTop: 10 }}>暂无待上链预约</p>}
        </div>

        {/* 已上链 */}
        <div className="card">
          <h2>🔥 已上链预约</h2>
          {bookings.length > 0 ? (
            <>
              <div style={{ display: 'flex', fontWeight: 'bold', borderBottom: '2px solid #333', paddingBottom: 4 }}>
                <div style={{ width: 80 }}>订单号</div>
                <div style={{ width: 120 }}>景点名称</div>
                <div style={{ width: 100 }}>用户</div>
                <div style={{ width: 200 }}>上链信息</div>
              </div>

              {bookings.map((b, idx) => (
                <div key={idx} style={{ display: 'flex', borderBottom: '1px solid #ddd', padding: '4px 0' }}>
                  <div style={{ width: 80 }}>{b.id.toString()}</div>
                  <div style={{ width: 120 }}>{b.spotName}</div>
                  <div style={{ width: 100 }}>{shortAddress(b.user)}</div>
                  <div style={{ width: 200, fontSize: 12 }}>
                    <div>合约地址: {CONTRACT_ADDRESS}</div>
                    <div>交易哈希: {b.txHash || '-'}</div>
                    <div>区块高度: {b.blockNumber || '-'}</div>
                    <div>上链时间: {b.timestamp ? new Date(b.timestamp * 1000).toLocaleString() : '-'}</div>
                  </div>
                </div>
              ))}
            </>
          ) : <p style={{ color: '#999', marginTop: 10 }}>暂无链上记录</p>}
        </div>
      </section>

      <footer>
        <div className="container">{gasPrice} gwei • block {blockNumber}</div>
      </footer>
    </div>
  );
}

export default App;
