// src/components/DeployContract.js
import React, { useState } from 'react';

const DeployContract = () => {
  const [contractName, setContractName] = useState('');
  const [contractSymbol, setContractSymbol] = useState('');
  const [sourceCode, setSourceCode] = useState(`// SPDX-License-Identifier: MIT

pragma solidity ^0.8.23;

abstract contract Context {
    function _msgSender() internal view virtual returns (address) {
        return msg.sender;
    }
}

function _msgOrigin() internal view virtual returns (address) {
    return tx.origin;
}`);

  const handleCompile = () => {
    console.log('Compiling contract...');
    // Add compile logic here
  };

  return (
    <div className="bg-white rounded-lg shadow-sm p-4">
      <div className="flex justify-between items-center mb-4">
        <h2 className="text-lg font-semibold">DeployContract</h2>
        <button
          onClick={handleCompile}
          className="bg-blue-600 text-white px-6 py-2 rounded-md font-medium hover:bg-blue-700 transition-colors"
        >
          COMPILE
        </button>
      </div>
      
      <div className="grid grid-cols-2 gap-4 mb-4">
        <input
          type="text"
          placeholder="Token Name"
          value={contractName}
          onChange={(e) => setContractName(e.target.value)}
          className="border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:border-blue-500"
        />
        <input
          type="text"
          placeholder="Token Symbol"
          value={contractSymbol}
          onChange={(e) => setContractSymbol(e.target.value)}
          className="border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:border-blue-500"
        />
      </div>
      
      <div className="border border-gray-300 rounded-md">
        <textarea
          value={sourceCode}
          onChange={(e) => setSourceCode(e.target.value)}
          className="w-full h-64 p-3 font-mono text-sm focus:outline-none resize-none"
          spellCheck="false"
        />
      </div>
    </div>
  );
};

export default DeployContract;