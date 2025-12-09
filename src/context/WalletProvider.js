import React, { useState, useEffect } from 'react';
import WalletContext from './WalletContext';
import { ethers } from 'ethers';

const WalletProvider = ({ children }) => {
  const [walletAddress, setWalletAddress] = useState(null);
  const [chainName, setChainName] = useState('');
  const [provider, setProvider] = useState(null);

  const getChainName = (chainId) => {
    const chains = {
      1: 'ETH',
      56: 'BSC',
    };
    return chains[chainId] || `Chain ${chainId}`;
  };

  const connectWallet = async () => {
    try {
      if (!window.ethereum) {
        alert('Please install MetaMask or Rabby wallet!');
        return false;
      }
  
      // ✅ STEP 1: Request wallet connection ONLY (connect popup)
      const accounts = await window.ethereum.request({ 
        method: 'eth_requestAccounts'  // Shows wallet popup ONLY
      });
      
      if (!accounts || accounts.length === 0) {
        console.error('No accounts returned');
        return false;
      }
  
      console.log('✅ Wallet connected:', accounts[0]);
      
      // ✅ STEP 2: Setup provider and update state (NO signature)
      const provider = new ethers.BrowserProvider(window.ethereum);
      const network = await provider.getNetwork();
      
      setProvider(provider);
      setWalletAddress(accounts[0]);
      setChainName(getChainName(Number(network.chainId)));
      
      return true;
    } catch (error) {
      console.error('Error connecting wallet:', error);
      if (error.code === 4001) {
        console.log('User rejected connection');
      }
      return false;
    }
  };
  
  
  
  const disconnectWallet = () => {
    setWalletAddress(null);
    setChainName('');
    setProvider(null);
  };

  useEffect(() => {
    // Clear wallet state on mount (page refresh)
    setWalletAddress(null);
    setChainName('');
    setProvider(null);

    // Check if wallet is already connected and disconnect it
    const checkAndDisconnect = async () => {
      if (window.ethereum) {
        try {
          // Check if there are already connected accounts
          const accounts = await window.ethereum.request({ 
            method: 'eth_accounts' 
          });
          
          // If accounts exist, revoke permissions to force re-connection
          if (accounts && accounts.length > 0) {
            try {
              await window.ethereum.request({
                method: 'wallet_revokePermissions',
                params: [{ eth_accounts: {} }]
              });
              console.log('Previous connection revoked');
            } catch (revokeError) {
              // Some wallets might not support this, that's okay
              console.log('Could not revoke permissions:', revokeError);
            }
          }
        } catch (error) {
          console.log('Error checking accounts:', error);
        }
      }
    };

    checkAndDisconnect();

    const handleAccountsChanged = (accounts) => {
      if (accounts.length === 0) {
        disconnectWallet();
      } else {
        setWalletAddress(accounts[0]);
      }
    };

    const handleChainChanged = async () => {
      // Refresh the page on chain change to reset the provider
      window.location.reload();
    };

    if (window.ethereum) {
      window.ethereum.on('accountsChanged', handleAccountsChanged);
      window.ethereum.on('chainChanged', handleChainChanged);
    }

    return () => {
      if (window.ethereum) {
        window.ethereum.removeListener('accountsChanged', handleAccountsChanged);
        window.ethereum.removeListener('chainChanged', handleChainChanged);
      }
    };
  }, []);

  return (
    <WalletContext.Provider
      value={{
        walletAddress,
        chainName,
        provider,
        connectWallet,
        disconnectWallet,
      }}
    >
      {children}
    </WalletContext.Provider>
  );
};

export default WalletProvider;