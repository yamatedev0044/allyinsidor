// src/components/Detail.js
import React, { useState, useEffect } from 'react';
import { ethers } from 'ethers';

const Detail = ({ contractAddress }) => {
  const [tokenInfo, setTokenInfo] = useState({
    name: '--',
    symbol: '--',
    totalSupply: '--',
    pairETH: '--',
    mc: '--',
    bb: '--',
    function: '--',
    taxBuySell: '--',
    dBlocks: '--',
    decimals: '--',
    maxTxWei: '--',
    ownerETH: '--'
  });
  const [activeTab, setActiveTab] = useState('DEXTOOLS');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchTokenInfo();
  }, [contractAddress]);

  const fetchTokenInfo = async () => {
    try {
      setLoading(true);
      const provider = new ethers.BrowserProvider(window.ethereum);
      
      // ERC20 ABI for basic token info
      const erc20Abi = [
        'function name() view returns (string)',
        'function symbol() view returns (string)',
        'function totalSupply() view returns (uint256)',
        'function decimals() view returns (uint8)'
      ];
      
      const contract = new ethers.Contract(contractAddress, erc20Abi, provider);
      
      const [name, symbol, totalSupply, decimals] = await Promise.all([
        contract.name(),
        contract.symbol(),
        contract.totalSupply(),
        contract.decimals()
      ]);
      
      setTokenInfo({
        name,
        symbol,
        totalSupply: ethers.formatUnits(totalSupply, decimals),
        decimals: decimals.toString(),
        pairETH: '--',
        mc: '--',
        bb: '--',
        function: '--',
        taxBuySell: '--',
        dBlocks: '--',
        maxTxWei: '--',
        ownerETH: '--'
      });
    } catch (error) {
      console.error('Error fetching token info:', error);
    } finally {
      setLoading(false);
    }
  };

  const tabs = ['DEXTOOLS', 'CONTRACT', 'OWNER', 'WARNS', 'TS', 'HONEYPOTS'];

  return (
    <div className="card mb-4 bg-white rounded-lg shadow-sm p-6 border border-gray-200">
      <div className="flex justify-between items-center mb-4">
        <h2 className="text-lg font-semibold">Detail</h2>
      </div>
      
      <div className="flex gap-2 mb-6 flex-wrap">
        {tabs.map((tab) => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`px-3 py-1 rounded text-xs font-medium transition-colors ${
              activeTab === tab
                ? 'bg-blue-600 text-white'
                : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="text-center py-8 text-gray-500 text-sm">Loading token information...</div>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
          <div>
            <span className="text-xs text-gray-500">Name:</span>
            <p className="text-sm font-medium">{tokenInfo.name}</p>
          </div>
          <div>
            <span className="text-xs text-gray-500">Symbol:</span>
            <p className="text-sm font-medium">{tokenInfo.symbol}</p>
          </div>
          <div>
            <span className="text-xs text-gray-500">TSupply:</span>
            <p className="text-sm font-medium">{tokenInfo.totalSupply}</p>
          </div>
          <div>
            <span className="text-xs text-gray-500">PairETH:</span>
            <p className="text-sm font-medium">{tokenInfo.pairETH}</p>
          </div>
          <div>
            <span className="text-xs text-gray-500">MC:</span>
            <p className="text-sm font-medium">{tokenInfo.mc}</p>
          </div>
          <div>
            <span className="text-xs text-gray-500">BB:</span>
            <p className="text-sm font-medium">{tokenInfo.bb}</p>
          </div>
          <div>
            <span className="text-xs text-gray-500">Function:</span>
            <p className="text-sm font-medium">{tokenInfo.function}</p>
          </div>
          <div>
            <span className="text-xs text-gray-500">Tax B/S:</span>
            <p className="text-sm font-medium">{tokenInfo.taxBuySell}</p>
          </div>
          <div>
            <span className="text-xs text-gray-500">DBlocks:</span>
            <p className="text-sm font-medium">{tokenInfo.dBlocks}</p>
          </div>
          <div>
            <span className="text-xs text-gray-500">Decimals:</span>
            <p className="text-sm font-medium">{tokenInfo.decimals}</p>
          </div>
          <div>
            <span className="text-xs text-gray-500">MaxT/Wei:</span>
            <p className="text-sm font-medium">{tokenInfo.maxTxWei}</p>
          </div>
          <div>
            <span className="text-xs text-gray-500">OwnerETH:</span>
            <p className="text-sm font-medium">{tokenInfo.ownerETH}</p>
          </div>
        </div>
      )}

      <div className="mt-6 pt-4 border-t">
        <div className="flex items-center justify-between">
          <h3 className="font-semibold text-sm">HoneyPot Info</h3>
          <button className="text-gray-400 hover:text-gray-600">👁️</button>
        </div>
      </div>
    </div>
  );
};

export default Detail;