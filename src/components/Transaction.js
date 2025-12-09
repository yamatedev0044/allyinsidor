// src/components/Transaction.js
import React, { useState, useEffect } from 'react';

const Transaction = ({ contractAddress }) => {
  const [transactions, setTransactions] = useState([]);
  const [filter, setFilter] = useState('ALL');

  useEffect(() => {
    // Fetch transactions from your backend/blockchain
    // This is placeholder
    setTransactions([]);
  }, [contractAddress, filter]);

  const filters = ['UNSTOP', 'REFRESH', 'STOP SELL', 'RUG FULL'];

  return (
    <div className="bg-white rounded-lg shadow-sm p-6 border border-gray-200">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-lg font-semibold">Transaction</h2>
        <div className="flex gap-2">
          {filters.map((btn) => (
            <button
              key={btn}
              className={`px-3 py-1 text-xs rounded font-medium ${
                btn === 'UNSTOP' 
                  ? 'bg-red-600 text-white' 
                  : btn === 'RUG PULL'
                  ? 'bg-red-600 text-white'
                  : 'bg-blue-600 text-white'
              } hover:opacity-90 transition-opacity`}
            >
              {btn}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};

export default Transaction;