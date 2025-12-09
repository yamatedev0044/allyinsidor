// src/components/Landing.js
import React, { useState, useRef } from 'react';
import { useParams, useLocation } from 'react-router-dom';
import Setting from './Setting';
import DeployContract from './DeployContract';
import Action from './Action';
import SubWallet from './SubWallet';
import Order from './Order';
import Position from './Position';
import Detail from './Detail';
import Transaction from './Transaction';

const Landing = ({ walletAddress }) => {
  const { contractAddress } = useParams();
  const location = useLocation();
  const [wallets, setWallets] = useState([]);
  const [hoveredWalletId, setHoveredWalletId] = useState(null);
  const depositHandlerRef = useRef(null);
  const clearSelectionRef = useRef(null);

  const isContractView = location.pathname.includes('/contract/');

  const handleWalletsChange = (updatedWallets) => {
    setWallets(updatedWallets);
  };

  const handleWalletHover = (walletId) => {
    setHoveredWalletId(walletId);
  };

  const handleDepositRequest = (handler) => {
    depositHandlerRef.current = handler;
  };

  const handleDepositComplete = (depositsToMake, totalDeposit, totalGasFee) => {
    if (depositHandlerRef.current) {
      depositHandlerRef.current(depositsToMake, totalDeposit, totalGasFee);
    }
  };

  // Called by SubWallet to give us a way to clear all selections
  const handleClearSelectionRegister = (fn) => {
    clearSelectionRef.current = fn;
  };

  // Function passed to Action: when D key is pressed twice, Action calls this
  const handleClearSelectionInvoke = () => {
    if (clearSelectionRef.current) {
      clearSelectionRef.current();
    }
  };

  return (
    <div
      className="container d-flex justify-content-between align-items-start flex-wrap xl-gap"
      style={{
        position: 'relative',
        padding: '20px',
        maxWidth: '1400px',
        margin: '0 auto',
      }}
    >
      <div className="col-xl-7 col-12 pe-xl-4">
        <Setting walletAddress={walletAddress} />
        {isContractView ? (
          <>
            <Position
              walletAddress={walletAddress}
              contractAddress={contractAddress}
              wallets={wallets}
              hoveredWalletId={hoveredWalletId}
              onWalletHover={handleWalletHover}
            />
            <Detail
              walletAddress={walletAddress}
              contractAddress={contractAddress}
            />
            <Transaction
              walletAddress={walletAddress}
              contractAddress={contractAddress}
            />
          </>
        ) : (
          <DeployContract />
        )}
      </div>
      <div className="col-xl-5 col-12">
        <Action
          walletAddress={walletAddress}
          contractAddress={contractAddress}
          wallets={wallets}
          onDepositComplete={handleDepositComplete}
          onClearSelection={handleClearSelectionInvoke}
        />
        <SubWallet
          walletAddress={walletAddress}
          onWalletsChange={handleWalletsChange}
          hoveredWalletId={hoveredWalletId}
          onWalletHover={handleWalletHover}
          onDepositRequest={handleDepositRequest}
          onClearSelection={handleClearSelectionRegister}
        />
        <Order
          walletAddress={walletAddress}
          contractAddress={contractAddress}
          wallets={wallets}
        />
      </div>
    </div>
  );
};

export default Landing;