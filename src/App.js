import React from 'react';
import { HashRouter, Routes, Route, useNavigate, useLocation } from "react-router-dom";
import { useWallet } from './context/WalletContext';
import Navbar from "./components/Navbar";
import Landing from "./components/Landing";

const AppContent = () => {
  const { walletAddress, chainName, connectWallet, disconnectWallet } = useWallet();
  const navigate = useNavigate();
  const location = useLocation();

  const handleConnect = async () => {
    // Call connectWallet - it will handle both connection and signature request
    // The state change will automatically trigger re-render
    await connectWallet();
  };

  const handleSearch = (contractAddress) => {
    navigate(`/contract/${contractAddress}`);
  };

  // Check if we're on a contract page
  const isContractPage = location.pathname.startsWith('/contract/');

  return (
    <div className="min-h-screen bg-gray-100">
      <Navbar 
        walletAddress={walletAddress}
        chainName={chainName}
        onConnect={handleConnect}
        onDisconnect={disconnectWallet}
        onSearch={handleSearch}
        showSearch={!isContractPage && !!walletAddress}
      />
      
      {!walletAddress ? (
        <div className="flex items-center justify-center h-[calc(100vh-73px)] bg-gray-200">
          <p className="text-gray-500 text-lg">
            Please connect your wallet to continue
          </p>
        </div>
      ) : (
        <Routes>
          <Route path="/" element={<Landing walletAddress={walletAddress} />} />
          <Route 
            path="/contract/:contractAddress" 
            element={<Landing walletAddress={walletAddress} />} 
          />
        </Routes>
      )}
    </div>
  );
};

const App = () => {
  return (
    <HashRouter>
      <AppContent />
    </HashRouter>
  );
};

export default App;