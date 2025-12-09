// src/components/Position.js
import React, { useState, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';

// Uniswap V2 Mainnet Addresses
const UNISWAP_V2_FACTORY = '0x5C69bEe701ef814a2B6a3Edd4B1652CB9cc5aA6f';
const WETH = '0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2';

const Position = ({ contractAddress, wallets = [], tokenSymbol = 'TOKEN', hoveredWalletId, onWalletHover }) => {
  const [position, setPosition] = useState([]);
  const [showTpSlModal, setShowTpSlModal] = useState(false);
  const [showWithdrawModal, setShowWithdrawModal] = useState(false);
  const [selectedPosition, setSelectedPosition] = useState(null);
  const [tpValue, setTpValue] = useState('');
  const [slValue, setSlValue] = useState('');
  const [withdrawAddress, setWithdrawAddress] = useState('');
  const [tokenPrice, setTokenPrice] = useState(0.0005);
  const [tokenBalances, setTokenBalances] = useState({});

  const fetchTokenBalance = useCallback(async (walletAddress, tokenAddress) => {
    if (!tokenAddress || !walletAddress) return '0';
    try {
      const data = `0x70a08231000000000000000000000000${walletAddress.slice(2)}`;
      const res = await fetch('https://ethereum.publicnode.com', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          jsonrpc: '2.0',
          method: 'eth_call',
          params: [{ to: tokenAddress, data }, 'latest'],
          id: 1
        })
      });
      const result = await res.json();
      if (result.result && result.result !== '0x') {
        const balance = parseInt(result.result, 16);
        return (balance / 1e18).toFixed(4);
      }
      return '0';
    } catch (e) {
      return '0';
    }
  }, []);

  // ✅ REAL UNISWAP V2 PRICE FETCHING
  const fetchTokenPrice = useCallback(async (tokenAddress) => {
    if (!tokenAddress || tokenAddress.toLowerCase() === WETH.toLowerCase()) {
      return 0.0005;
    }

    try {
      const factoryData = `0x0dfe1681${WETH.slice(2).padStart(64, '0')}${tokenAddress.slice(2).padStart(64, '0')}`;
      
      const pairRes = await fetch('https://ethereum.publicnode.com', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          jsonrpc: '2.0',
          method: 'eth_call',
          params: [{ to: UNISWAP_V2_FACTORY, data: factoryData }, 'latest'],
          id: 1
        })
      });
      
      const pairResult = await pairRes.json();
      if (!pairResult.result || pairResult.result === '0x0000000000000000000000000000000000000000') {
        return 0.0005;
      }
      
      const pairAddress = '0x' + pairResult.result.slice(-40);
      const reservesData = '0x0902f1ac';
      const reservesRes = await fetch('https://ethereum.publicnode.com', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          jsonrpc: '2.0',
          method: 'eth_call',
          params: [{ to: pairAddress, data: reservesData }, 'latest'],
          id: 1
        })
      });
      
      const reservesResult = await reservesRes.json();
      if (!reservesResult.result || reservesResult.result === '0x') {
        return 0.0005;
      }
      
      const reserve0 = parseInt('0x' + reservesResult.result.slice(2 + 64, 2 + 128), 16) / 1e18;
      const reserve1 = parseInt('0x' + reservesResult.result.slice(2 + 128, 2 + 192), 16) / 1e18;
      
      let price;
      const token0IsWETH = WETH.toLowerCase() < tokenAddress.toLowerCase();
      
      if (token0IsWETH) {
        price = reserve0 > 0 ? reserve1 / reserve0 : 0;
      } else {
        price = reserve1 > 0 ? reserve0 / reserve1 : 0;
      }
      
      return price || 0.0005;
      
    } catch (error) {
      console.error('Uniswap V2 price error:', error);
      return 0.0005;
    }
  }, []);

 // ✅ Initial position update - preserves TP/SL
 useEffect(() => {
  const updatePosition = async () => {
    if (!wallets.length) {
      setPosition([]);
      return;
    }

    let currentTokenPrice = tokenPrice;
    if (contractAddress) {
      try {
        currentTokenPrice = await fetchTokenPrice(contractAddress);
        setTokenPrice(currentTokenPrice);
      } catch (error) {
        console.error('Price fetch error:', error);
      }
    }

    setPosition(prev => {
      return wallets.map(wallet => {
        // Always prioritize local token balance from purchases
        let tokenBalance = '0';
        if (tokenBalances[wallet.id] !== undefined) {
          tokenBalance = tokenBalances[wallet.id].toString();
        } else if (wallet.tokenBalance) {
          tokenBalance = wallet.tokenBalance.toString();
        }
        
        const tokenAmount = parseFloat(tokenBalance);
        const tokenValue = tokenAmount > 0 ? (tokenAmount * currentTokenPrice).toFixed(4) : '0.0000';
        
        const currentPos = prev.find(p => p.id === wallet.id);
        const tpSl = currentPos ? { tp: currentPos.tp, sl: currentPos.sl } : { tp: '--', sl: '--' };

        return {
          id: wallet.id,
          wallet: wallet.name,
          address: wallet.address,
          tokenBalance: tokenBalance,
          ethBalance: wallet.balance || '0.0000',
          tokenValue,
          balance: `${tokenBalance} / ${tokenValue} ETH`,
          tpSl: `${tpSl.tp}/${tpSl.sl}`,
          tp: tpSl.tp,
          sl: tpSl.sl
        };
      });
    });
  };

  updatePosition();
}, [wallets, contractAddress, fetchTokenPrice, fetchTokenBalance, tokenPrice, tokenBalances]);

  // ✅ Interval update for token price changes
  useEffect(() => {
    if (!wallets.length || !contractAddress) return;
    
    const interval = setInterval(async () => {
      try {
        const currentTokenPrice = await fetchTokenPrice(contractAddress);

        const updatedPosition = await Promise.all(
          wallets.map(async (wallet) => {
            // Use local token balance if available
            const tokenBalance = tokenBalances[wallet.id] 
              ? tokenBalances[wallet.id].toString()
              : await fetchTokenBalance(wallet.address, contractAddress);
              
            const tokenAmount = parseFloat(tokenBalance);
            const tokenValue = tokenAmount > 0 ? (tokenAmount * currentTokenPrice).toFixed(4) : '0.0000';
            
            const currentPos = position.find(p => p.id === wallet.id);
            return {
              id: wallet.id,
              wallet: wallet.name,
              address: wallet.address,
              tokenBalance,
              ethBalance: wallet.balance || '0.0000',
              tokenValue,
              balance: `${tokenBalance} / ${tokenValue} ETH`,
              tp: currentPos?.tp || '--',
              sl: currentPos?.sl || '--',
              tpSl: currentPos?.tpSl || '--/--'
            };
          })
        );
        setPosition(updatedPosition);
      } catch (error) {
        console.error('Interval update error:', error);
      }
    }, 15000);
    
    return () => clearInterval(interval);
  }, [wallets, contractAddress, position, fetchTokenPrice, fetchTokenBalance, tokenBalances]);

  // ✅ Listen for token purchases - IMMEDIATE UPDATE
  useEffect(() => {
    const handleTokenPurchase = (event) => {
      const { purchases, tokenPrice: purchasePrice } = event.detail;
      
      // Update token balances immediately
      setTokenBalances(prev => {
        const newBalances = { ...prev };
        purchases.forEach(purchase => {
          const currentBalance = parseFloat(newBalances[purchase.walletId] || '0');
          newBalances[purchase.walletId] = (currentBalance + purchase.tokensBought).toFixed(4);
        });
        return newBalances;
      });

      // Update position display immediately
      setPosition(prev => {
        return prev.map(pos => {
          const purchase = purchases.find(p => p.walletId === pos.id);
          if (purchase) {
            const currentTokenBalance = parseFloat(pos.tokenBalance || '0');
            const newTokenBalance = (currentTokenBalance + purchase.tokensBought).toFixed(4);
            const newTokenValue = (parseFloat(newTokenBalance) * (purchasePrice || tokenPrice)).toFixed(4);
            
            return {
              ...pos,
              tokenBalance: newTokenBalance,
              tokenValue: newTokenValue,
              balance: `${newTokenBalance} / ${newTokenValue} ETH`
            };
          }
          return pos;
        });
      });
    };

    window.addEventListener('tokensPurchased', handleTokenPurchase);
    return () => window.removeEventListener('tokensPurchased', handleTokenPurchase);
  }, [tokenPrice]);


  useEffect(() => {
    const handleTokensSold = (event) => {
      const { sales, tokenPrice: salePrice } = event.detail;
      
      // Update tokenBalances state
      setTokenBalances(prev => {
        const newBalances = { ...prev };
        sales.forEach(sale => {
          const currentBalance = parseFloat(newBalances[sale.walletId] || '0');
          newBalances[sale.walletId] = Math.max(0, currentBalance - sale.tokensSold).toFixed(4);
        });
        return newBalances;
      });
  
      // Update position display
      setPosition(prev => prev.map(pos => {
        const sale = sales.find(s => s.walletId === pos.id);
        if (sale) {
          const currentTokenBalance = parseFloat(pos.tokenBalance || '0');
          const newTokenBalance = Math.max(0, currentTokenBalance - sale.tokensSold).toFixed(4);
          const newTokenValue = (parseFloat(newTokenBalance) * (salePrice || tokenPrice)).toFixed(4);
          return {
            ...pos,
            tokenBalance: newTokenBalance,
            tokenValue: newTokenValue,
            balance: `${newTokenBalance} / ${newTokenValue} ETH`
          };
        }
        return pos;
      }));
    };
  
    window.addEventListener('tokensSold', handleTokensSold);
    return () => window.removeEventListener('tokensSold', handleTokensSold);
  }, [tokenPrice]);



  const handleEditTpSl = (pos) => {
    setSelectedPosition(pos);
    setTpValue(pos.tp === '--' ? '' : pos.tp);
    setSlValue(pos.sl === '--' ? '' : pos.sl);
    setShowTpSlModal(true);
  };

  const handleSaveTpSl = () => {
    if (!selectedPosition) return;

    const tp = tpValue || '--';
    const sl = slValue || '--';

    setPosition(prev => prev.map(pos => 
      pos.id === selectedPosition.id 
        ? { ...pos, tp, sl, tpSl: `${tp}/${sl}` }
        : pos
    ));

    setShowTpSlModal(false);
    setSelectedPosition(null);
    setTpValue('');
    setSlValue('');
  };

  const handleWithdrawClick = (pos) => {
    setSelectedPosition(pos);
    setWithdrawAddress('');
    setShowWithdrawModal(true);
  };

  const handleWithdrawSubmit = () => {
    if (!withdrawAddress || !withdrawAddress.startsWith('0x') || withdrawAddress.length !== 42) {
      alert('Please enter a valid destination address');
      return;
    }
    console.log(`Withdrawing tokens from ${selectedPosition?.wallet} to ${withdrawAddress}`);
    setShowWithdrawModal(false);
    setSelectedPosition(null);
    setWithdrawAddress('');
  };

  const truncateAddress = (addr) => addr ? `${addr.substring(0, 4)}...${addr.substring(addr.length - 4)}` : '';

  return (
    <div className="card mb-4 bg-white rounded-lg shadow-sm p-4">
      <h2 className="text-lg font-semibold mb-4">Position</h2>
      
      {position.length === 0 ? (
        <div className="text-gray-500 text-center py-8">No wallets found</div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full">
            <tbody>
              {position.map((pos) => (
                <tr 
                  key={pos.id} 
                  className={`border-b border-gray-100 ${hoveredWalletId === pos.id ? 'bg-green-50' : 'hover:bg-gray-50'}`} 
                  style={{ height: '60px' }}
                  onMouseEnter={() => onWalletHover && onWalletHover(pos.id)}
                  onMouseLeave={() => onWalletHover && onWalletHover(null)}
                >
                  <td className="px-2 text-gray-700 text-sm">{pos.wallet}</td>
                  <td className="px-2 text-gray-700 text-sm">{pos.balance}</td>
                  <td className="px-2 text-gray-700 text-sm">{pos.tpSl}</td>
                  <td className="px-2">
                    <div className="flex gap-2">
                      <button 
                        onClick={() => handleEditTpSl(pos)}
                        className="p-1 text-blue-600 hover:bg-blue-50 rounded"
                        title="Edit TP/SL"
                      >
                        <img alt="Edit" className="w-5 h-5" src="img/Edit.svg" />
                      </button>
                      <button 
                        onClick={() => handleWithdrawClick(pos)}
                        className="p-1 text-blue-600 hover:bg-blue-50 rounded"
                        title="Withdraw"
                      >
                        <img alt="Withdraw" className="w-5 h-5" src="img/Withdraw.svg" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* TP/SL Modal */}
      {showTpSlModal && createPortal(
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0, 0, 0, 0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 99999 }}>
          <div className="bg-white rounded-xl shadow-xl p-6 relative" style={{ width: '450px' }}>
            <button 
              onClick={() => { setShowTpSlModal(false); setSelectedPosition(null); }}
              className="absolute bg-blue-600 text-white rounded-full w-8 h-8 flex items-center justify-center hover:bg-blue-700 text-xl font-bold"
              style={{ top: '-12px', right: '-12px' }}
            >
              ×
            </button>
            <h2 className="text-xl font-semibold text-center mb-6">Set TP/SL</h2>
            <p className="text-sm text-gray-500 mb-6 text-center">
              Wallet: {selectedPosition?.wallet} ({truncateAddress(selectedPosition?.address)})
            </p>
            <div className="space-y-4">
              <div>
                <label className="block text-gray-700 text-sm font-medium mb-2">Take Profit (%)</label>
                <input 
                  type="number" 
                  value={tpValue} 
                  onChange={(e) => setTpValue(e.target.value)} 
                  placeholder="e.g., 50" 
                  className="w-full border border-gray-300 rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500" 
                />
              </div>
              <div>
                <label className="block text-gray-700 text-sm font-medium mb-2">Stop Loss (%)</label>
                <input 
                  type="number" 
                  value={slValue} 
                  onChange={(e) => setSlValue(e.target.value)} 
                  placeholder="e.g., -20" 
                  className="w-full border border-gray-300 rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500" 
                />
              </div>
            </div>
            <div className="flex justify-end gap-3 mt-6">
              <button 
                onClick={() => { setShowTpSlModal(false); setSelectedPosition(null); }}
                className="px-8 py-2 border border-blue-600 text-blue-600 rounded-lg hover:bg-blue-50 transition-colors font-medium"
              >
                CANCEL
              </button>
              <button 
                onClick={handleSaveTpSl}
                className="px-8 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors font-medium"
              >
                SAVE
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* Withdraw Modal */}
      {showWithdrawModal && createPortal(
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0, 0, 0, 0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 99999 }}>
          <div className="bg-white rounded-xl shadow-xl p-6 relative" style={{ width: '450px' }}>
            <button 
              onClick={() => { setShowWithdrawModal(false); setSelectedPosition(null); }}
              className="absolute bg-blue-600 text-white rounded-full w-8 h-8 flex items-center justify-center hover:bg-blue-700 text-xl font-bold"
              style={{ top: '-12px', right: '-12px' }}
            >
              ×
            </button>
            <h2 className="text-xl font-semibold text-center mb-6">Withdraw Tokens</h2>
            <p className="text-sm text-gray-500 mb-4 text-center">
              From: {selectedPosition?.wallet} ({truncateAddress(selectedPosition?.address)})
            </p>
            <p className="text-sm text-gray-600 mb-6 text-center">
              Balance: {selectedPosition?.tokenBalance} tokens
            </p>
            <div>
              <label className="block text-gray-700 text-sm font-medium mb-2">To</label>
              <input 
                type="text" 
                value={withdrawAddress} 
                onChange={(e) => setWithdrawAddress(e.target.value)} 
                placeholder="Destination address" 
                className="w-full border border-gray-300 rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500" 
              />
            </div>
            <div className="flex justify-end gap-3 mt-6">
              <button 
                onClick={() => { setShowWithdrawModal(false); setSelectedPosition(null); }}
                className="px-8 py-2 border border-blue-600 text-blue-600 rounded-lg hover:bg-blue-50 transition-colors font-medium"
              >
                CANCEL
              </button>
              <button 
                onClick={handleWithdrawSubmit}
                className="px-8 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors font-medium"
              >
                WITHDRAW
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
};

export default Position;