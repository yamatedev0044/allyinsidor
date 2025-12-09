// src/components/Navbar.js
import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';

const Navbar = ({ walletAddress, chainName, onConnect, onDisconnect, onSearch, showSearch }) => {
  const [contractAddress, setContractAddress] = useState('');
  const [showDropdown, setShowDropdown] = useState(false);
  const navigate = useNavigate();

  const truncateAddress = (address) => {
    if (!address) return '';
    return `${address.substring(0, 4)}...${address.substring(address.length - 4)}`;
  };

  const handleSearch = () => {
    if (contractAddress.trim()) {
      onSearch(contractAddress.trim());
      setContractAddress('');
    }
  };

  const handleKeyPress = (e) => {
    if (e.key === 'Enter') {
      handleSearch();
    }
  };

  const copyAddress = () => {
    navigator.clipboard.writeText(walletAddress);
    alert('Address copied!');
  };

  return (
    <nav className="bg-white px-8 py-4 flex justify-between items-center border-b">
      <div className="flex gap-8">
        <button 
          onClick={() => navigate('/')}
          className="text-gray-800 font-medium hover:text-blue-600 transition-colors"
        >
          Home
        </button>
        <button 
          onClick={() => navigate('/contracts')}
          className="text-gray-800 font-medium hover:text-blue-600 transition-colors"
        >
          Contracts
        </button>
      </div>
      
      <div className="flex items-center gap-4">
        {!walletAddress ? (
          <button 
            onClick={onConnect}
            className="bg-blue-600 text-white px-6 py-2 rounded-md font-medium hover:bg-blue-700 transition-colors"
          >
            CONNECT
          </button>
        ) : (
          <>
            {showSearch && (
              <>
                <input 
                  type="text" 
                  placeholder="Contract Address"
                  value={contractAddress}
                  onChange={(e) => setContractAddress(e.target.value)}
                  onKeyPress={handleKeyPress}
                  className="border border-gray-300 px-4 py-2 rounded-md w-64 focus:outline-none focus:border-blue-500"
                />
                <button 
                  onClick={handleSearch}
                  className="bg-blue-600 p-2 rounded-md hover:bg-blue-700 transition-colors"
                >
                  <span className="text-white">🔍</span>
                </button>
              </>
            )}
            
            <div className="relative">
              <button 
                onClick={() => setShowDropdown(!showDropdown)}
                className="bg-blue-600 text-white px-6 py-2 rounded-md font-medium hover:bg-blue-700 transition-colors"
              >
                {truncateAddress(walletAddress)}
              </button>
              
              {showDropdown && (
                <div className="absolute right-0 mt-2 w-48 bg-white rounded-md shadow-lg border z-50">
                  <div className="py-1">
                    <div className="px-4 py-2 text-sm text-gray-500 border-b">
                      {chainName}
                    </div>
                    <button
                      onClick={copyAddress}
                      className="w-full text-left px-4 py-2 text-sm text-gray-700 hover:bg-gray-100"
                    >
                      Copy Address
                    </button>
                    <button
                      onClick={() => {
                        onDisconnect();
                        setShowDropdown(false);
                      }}
                      className="w-full text-left px-4 py-2 text-sm text-red-600 hover:bg-gray-100"
                    >
                      Disconnect
                    </button>
                  </div>
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </nav>
  );
};

export default Navbar;