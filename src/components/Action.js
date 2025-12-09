// src/components/Action.js
import React, { useState, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { ethers } from 'ethers';

const Action = ({
  onBuyClick,
  wallets = [],
  onDepositComplete,
  tokenPrice = 0.0005,
  onClearSelection,
  contractAddress: tokenContractAddress,
}) => {
  const [ogRouter, setOgRouter] = useState(false);
  const [autoBuy, setAutoBuy] = useState(false);
  const [autoSell, setAutoSell] = useState(false);
  const [random, setRandom] = useState(false);
  const [ethPrice, setEthPrice] = useState('--');
  const [gwei, setGwei] = useState('--');
  const [block, setBlock] = useState('--');
  const [showDepositModal, setShowDepositModal] = useState(false);
  const [subWallets, setSubWallets] = useState([]);
  const [depositAmounts, setDepositAmounts] = useState({});
  const [globalDepositAmount, setGlobalDepositAmount] = useState('');
  const [autoBuyCountdown, setAutoBuyCountdown] = useState(0);
  const [autoSellCountdown, setAutoSellCountdown] = useState(0);
  const [slippage, setSlippage] = useState('0.01');
  const [slippagePercent, setSlippagePercent] = useState('80');
  const [sellWalletAddress, setSellWalletAddress] = useState('');
  const [accountsPercent, setAccountsPercent] = useState(100);
  const [isBuying, setIsBuying] = useState(false);
  const [isSelling, setIsSelling] = useState(false);

  // Settings from Setting component
  const [ethAmountSetting, setEthAmountSetting] = useState(0.1);
  const [method, setMethod] = useState('Single');

  // ✅ Token balance fetcher (from Position.js)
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

  // ====== ETH / gas / price fetch ======
  const fetchEthData = async () => {
    try {
      const rpcUrl = 'https://ethereum.publicnode.com';

      const gasRes = await fetch(rpcUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          jsonrpc: '2.0',
          method: 'eth_gasPrice',
          params: [],
          id: 1,
        }),
      });
      const gasData = await gasRes.json();
      if (gasData.result) {
        setGwei((parseInt(gasData.result, 16) / 1e9).toFixed(2));
      }

      const blockRes = await fetch(rpcUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          jsonrpc: '2.0',
          method: 'eth_blockNumber',
          params: [],
          id: 2,
        }),
      });
      const blockData = await blockRes.json();
      if (blockData.result) {
        setBlock(parseInt(blockData.result, 16).toLocaleString());
      }

      const priceRes = await fetch(
        'https://api.coingecko.com/api/v3/simple/price?ids=ethereum&vs_currencies=usd',
      );
      const priceData = await priceRes.json();
      if (priceData.ethereum && priceData.ethereum.usd) {
        setEthPrice(parseFloat(priceData.ethereum.usd).toFixed(2));
      }
    } catch (error) {
      console.error('Error fetching ETH data:', error);
    }
  };

  useEffect(() => {
    fetchEthData();
    const interval = setInterval(fetchEthData, 10000);
    return () => clearInterval(interval);
  }, []);

  // ====== Settings sync ======
  useEffect(() => {
    const applySettings = (settings) => {
      if (settings.accountsPercent) {
        setAccountsPercent(parseFloat(settings.accountsPercent) / 100);
      }
      if (settings.ethAmount) {
        const v = parseFloat(settings.ethAmount);
        setEthAmountSetting(isNaN(v) ? 0.1 : v);
      }
      if (settings.selectMode) {
        setMethod(settings.selectMode);
      }
    };

    const handleSettingsChange = (event) => {
      applySettings(event.detail || {});
    };

    const savedSettings = sessionStorage.getItem('settings');
    if (savedSettings) {
      try {
        const settings = JSON.parse(savedSettings);
        applySettings(settings);
      } catch (e) {
        console.error('Failed to parse settings:', e);
      }
    }

    window.addEventListener('settingsChanged', handleSettingsChange);
    return () => window.removeEventListener('settingsChanged', handleSettingsChange);
  }, []);

  // ====== Auto Buy countdown ======
  useEffect(() => {
    if (!autoBuy) {
      setAutoBuyCountdown(0);
      return;
    }

    const interval = 20;
    setAutoBuyCountdown(interval);

    const timer = setInterval(() => {
      setAutoBuyCountdown((prev) => {
        if (prev <= 1) {
          console.log('Auto Buy triggered');
          return interval;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [autoBuy]);

  // ====== Auto Sell countdown ======
  useEffect(() => {
    if (!autoSell) {
      setAutoSellCountdown(0);
      return;
    }

    const interval = 40;
    setAutoSellCountdown(interval);

    const timer = setInterval(() => {
      setAutoSellCountdown((prev) => {
        if (prev <= 1) {
          console.log('Auto Sell triggered');
          return interval;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [autoSell]);

  // ====== SINGLE SELL - Direct RPC transactions (NO Flashbots) ======
  const handleSingleSell = useCallback(async () => {
    if (isSelling) return;
    if (!ogRouter) {
      window.dispatchEvent(new CustomEvent('showToast', { 
        detail: { message: 'OG Router must be activated for Single Sell', type: 'error' } 
      }));
      return;
    }
    setIsSelling(true);

    try {
      const selectedWallets = wallets.filter(w => w.selected && w.name !== 'Wallet');
      
      if (selectedWallets.length === 0) {
        window.dispatchEvent(new CustomEvent('showToast', {
          detail: { message: 'Please select sub-wallets first', type: 'error' }
        }));
        setIsSelling(false);
        return;
      }

      if (!tokenContractAddress?.startsWith('0x') || tokenContractAddress.length !== 42) {
        window.dispatchEvent(new CustomEvent('showToast', {
          detail: { message: 'No valid token contract', type: 'error' }
        }));
        setIsSelling(false);
        return;
      }

      const walletsWithNoToken = [];
      const walletsWithNoEth = [];
      let hasValidWallets = false;

      for (const wallet of selectedWallets) {
        const tokenBalance = await fetchTokenBalance(wallet.address, tokenContractAddress);
        const tokenAmount = parseFloat(tokenBalance);
        const ethBalance = parseFloat(wallet.balance || 0);
        const gweiValue = parseFloat(gwei) || 20;
        const gasFeePerTx = 250000 * gweiValue * 1e9;

        if (tokenAmount === 0) {
          walletsWithNoToken.push(wallet.name);
        } else if (ethBalance < gasFeePerTx / 1e18) {
          walletsWithNoEth.push(wallet.name);
        } else {
          hasValidWallets = true;
        }
      }

      if (!hasValidWallets) {
        let message = 'Cannot sell: ';
        if (walletsWithNoToken.length > 0) {
          message += `${walletsWithNoToken.join(', ')} have 0 token balance`;
        }
        if (walletsWithNoEth.length > 0) {
          message += `${walletsWithNoToken.length > 0 ? ' and ' : ''}${walletsWithNoEth.join(', ')} have insufficient ETH for gas`;
        }
        window.dispatchEvent(new CustomEvent('showToast', { 
          detail: { message, type: 'error' } 
        }));
        setIsSelling(false);
        return;
      }

      if (walletsWithNoToken.length > 0 || walletsWithNoEth.length > 0) {
        window.dispatchEvent(new CustomEvent('showToast', { 
          detail: { 
            message: `Skipping ${walletsWithNoToken.length + walletsWithNoEth.length} invalid wallets`, 
            type: 'warning' 
          } 
        }));
      }

      const UNISWAP_V2_ROUTER = '0x7a250d5630B4cF539739dF2C5dAcb4c659F2488D';
      const WETH = '0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2';
      
      const routerABI = [
        'function swapExactTokensForETH(uint amountIn, uint amountOutMin, address[] calldata path, address to, uint deadline) external returns (uint[] memory amounts)',
        'function getAmountsOut(uint amountIn, address[] calldata path) external view returns (uint[] memory amounts)'
      ];
      const tokenABI = ['function approve(address spender, uint256 amount) external returns (bool)'];
      
      const provider = new ethers.JsonRpcProvider('https://ethereum.publicnode.com');
      const gweiValue = parseFloat(gwei) || 20;
      const gasLimitPerSwap = 250000;
      const deadline = Math.floor(Date.now() / 1000) + 60 * 20;

      let totalTokensSold = 0;
      let successCount = 0;
      const sales = [];

      window.dispatchEvent(new CustomEvent('showToast', {
        detail: { message: `Selling ${accountsPercent}% from ${selectedWallets.length} wallets...`, type: 'success' }
      }));

      for (const wallet of selectedWallets) {
        try {
          const signer = new ethers.Wallet(wallet.privateKey, provider);
          const tokenBalance = await fetchTokenBalance(wallet.address, tokenContractAddress);
          const tokenAmount = parseFloat(tokenBalance);
          
          if (tokenAmount <= 0) {
            continue;
          }

          const sellPercent = accountsPercent / 100;
          const tokensToSell = ethers.parseUnits((tokenAmount * sellPercent).toFixed(18), 18);

          const tokenContract = new ethers.Contract(tokenContractAddress, tokenABI, signer);
          const routerContract = new ethers.Contract(UNISWAP_V2_ROUTER, routerABI, signer);

          const allowance = await tokenContract.allowance(wallet.address, UNISWAP_V2_ROUTER);
          if (allowance < tokensToSell) {
            const approveTx = await tokenContract.approve(UNISWAP_V2_ROUTER, tokensToSell, {
              gasLimit: 100000,
              gasPrice: ethers.parseUnits((gweiValue * 1.1).toFixed(2), 'gwei')
            });
            await approveTx.wait();
          }

          const path = [tokenContractAddress, WETH];
          const amountsOut = await routerContract.getAmountsOut(tokensToSell, path);
          const amountOutMin = (amountsOut[1] * 995n) / 1000n / 1000n;

          const swapTx = await routerContract.swapExactTokensForETH(
            tokensToSell,
            amountOutMin,
            path,
            wallet.address,
            deadline,
            {
              gasLimit: gasLimitPerSwap,
              gasPrice: ethers.parseUnits((gweiValue * 1.1).toFixed(2), 'gwei')
            }
          );

          await swapTx.wait();
          
          const tokensSold = parseFloat(ethers.formatUnits(tokensToSell, 18));
          totalTokensSold += tokensSold;
          successCount++;
          sales.push({ walletId: wallet.id, tokensSold });

          console.log(`✅ ${wallet.name}: Sold ${tokensSold.toFixed(4)} tokens | Tx: ${swapTx.hash}`);

          await new Promise(resolve => setTimeout(resolve, 1000));

        } catch (error) {
          console.error(`❌ ${wallet.name}:`, error);
        }
      }

      window.dispatchEvent(new CustomEvent('tokensSold', {
        detail: { sales, tokenPrice }
      }));

      window.dispatchEvent(new CustomEvent('showToast', {
        detail: {
          message: `Single Sell: ${successCount}/${selectedWallets.length} success | ${totalTokensSold.toFixed(4)} tokens sold (${accountsPercent}%)`,
          type: 'success'
        }
      }));

    } catch (error) {
      console.error('Single Sell error:', error);
      window.dispatchEvent(new CustomEvent('showToast', {
        detail: { message: `Single Sell failed: ${error.message}`, type: 'error' }
      }));
    } finally {
      setIsSelling(false);
    }
  }, [isSelling, wallets, tokenContractAddress, gwei, accountsPercent, tokenPrice, fetchTokenBalance, ogRouter]);

  // ====== Deposit modal helpers ======
  const loadSubWallets = () => {
    const filteredWallets = wallets.filter((w) => w.name !== 'Wallet');
    setSubWallets(filteredWallets);

    const amounts = {};
    filteredWallets.forEach((w) => {
      amounts[w.id] = '0';
    });
    setDepositAmounts(amounts);
    setGlobalDepositAmount('');
  };

  const handleDeposit = () => {
    loadSubWallets();
    setShowDepositModal(true);
  };

  const handleDepositAmountChange = (id, value) => {
    if (value === '' || /^\d*\.?\d*$/.test(value)) {
      setDepositAmounts((prev) => ({ ...prev, [id]: value }));
    }
  };

  const handleGlobalDepositChange = (value) => {
    if (value === '' || /^\d*\.?\d*$/.test(value)) {
      setGlobalDepositAmount(value);
    }
  };

  const handleDepositSubmit = async () => {
    let totalDeposit = 0;
    const depositsToMake = [];

    // Check if global amount is set
    const globalAmount = parseFloat(globalDepositAmount);
    if (!isNaN(globalAmount) && globalAmount > 0) {
      // Deposit global amount to ALL sub-wallets
      subWallets.forEach((wallet) => {
        totalDeposit += globalAmount;
        depositsToMake.push({ walletId: wallet.id, amount: globalAmount });
      });
    } else {
      // Use individual amounts
      for (const [walletId, amount] of Object.entries(depositAmounts)) {
        const numAmount = parseFloat(amount);
        if (!isNaN(numAmount) && numAmount > 0) {
          totalDeposit += numAmount;
          depositsToMake.push({ walletId: parseInt(walletId, 10), amount: numAmount });
        }
      }
    }

    if (depositsToMake.length === 0) return;

    const mainWallet = wallets.find((w) => w.name === 'Wallet');
    if (!mainWallet) return;

    const mainBalance = parseFloat(mainWallet.balance);
    const gweiValue = parseFloat(gwei) || 0;
    const gasPerTransfer = 21000;
    const totalGasFee = (gasPerTransfer * depositsToMake.length * gweiValue) / 1e9;
    const totalRequired = totalDeposit + totalGasFee;

    if (mainBalance < totalRequired) {
      window.dispatchEvent(
        new CustomEvent('showToast', {
          detail: {
            message: `Insufficient balance. Required: ${totalRequired.toFixed(
              4,
            )} ETH (${totalDeposit.toFixed(4)} deposit + ${totalGasFee.toFixed(
              4,
            )} gas), Available: ${mainBalance.toFixed(4)} ETH`,
            type: 'error',
          },
        }),
      );
      return;
    }

    if (!window.ethereum) {
      window.dispatchEvent(
        new CustomEvent('showToast', {
          detail: {
            message: 'No Web3 wallet detected. Please install MetaMask or Rabby.',
            type: 'error',
          },
        }),
      );
      return;
    }

    setShowDepositModal(false);

    try {
      window.dispatchEvent(
        new CustomEvent('showToast', {
          detail: {
            message: `Processing ${depositsToMake.length} deposit transaction(s)...`,
            type: 'success',
          },
        }),
      );

      let successCount = 0;
      let failCount = 0;

      for (const deposit of depositsToMake) {
        const wallet = wallets.find((w) => w.id === deposit.walletId);
        if (!wallet) continue;

        try {
          const amountWei = '0x' + Math.floor(deposit.amount * 1e18).toString(16);

          const txHash = await window.ethereum.request({
            method: 'eth_sendTransaction',
            params: [
              {
                from: mainWallet.address,
                to: wallet.address,
                value: amountWei,
                gas: '0x5208',
              },
            ],
          });

          console.log(`Deposit to ${wallet.name}: ${txHash}`);
          successCount++;

          if (depositsToMake.indexOf(deposit) < depositsToMake.length - 1) {
            await new Promise((resolve) => setTimeout(resolve, 1000));
          }
        } catch (txError) {
          console.error(`Failed to deposit to ${wallet.name}:`, txError);
          failCount++;

          if (txError.code === 4001) {
            window.dispatchEvent(
              new CustomEvent('showToast', {
                detail: {
                  message: 'Transaction rejected by user',
                  type: 'error',
                },
              }),
            );
            break;
          }
        }
      }

      if (successCount > 0) {
        window.dispatchEvent(
          new CustomEvent('showToast', {
            detail: {
              message: `Successfully initiated ${successCount} deposit(s)${
                failCount > 0 ? ` (${failCount} failed)` : ''
              }. Balances will update after confirmation.`,
              type: 'success',
            },
          }),
        );

        setTimeout(() => {
          if (onDepositComplete) {
            onDepositComplete(depositsToMake, totalDeposit, totalGasFee);
          }
        }, 3000);
      } else if (failCount > 0) {
        window.dispatchEvent(
          new CustomEvent('showToast', {
            detail: {
              message: 'All deposit transactions failed',
              type: 'error',
            },
          }),
        );
      }
    } catch (error) {
      console.error('Deposit error:', error);
      window.dispatchEvent(
        new CustomEvent('showToast', {
          detail: {
            message: `Deposit failed: ${error.message || 'Unknown error'}`,
            type: 'error',
          },
        }),
      );
    }
  };

  const handleRefresh = () => {
    console.log('Refresh clicked');
    fetchEthData();
  };

  // ====== Random partition helper ======
  const createRandomPartition = (total, n) => {
    if (n <= 0 || total <= 0) return Array(n).fill(0);
    if (n === 1) return [total];

    const parts = [];
    let remaining = total;
    
    for (let i = 0; i < n - 1; i++) {
      const rand = Math.random() * remaining * 0.8;
      parts.push(rand);
      remaining -= rand;
    }
    parts.push(remaining);
    
    return parts;
  };

  // ====== BUNDLE BUY with Flashbots + Uniswap V2 ======
  const handleBundleBuy = useCallback(async () => {
    if (isBuying) return;
    setIsBuying(true);

    try {
      const selectedWallets = wallets.filter(
        (w) => w.selected && w.name !== 'Wallet',
      );

      if (selectedWallets.length === 0) {
        window.dispatchEvent(
          new CustomEvent('showToast', {
            detail: {
              message: 'Please select at least one sub-wallet to buy tokens',
              type: 'error',
            },
          }),
        );
        setIsBuying(false);
        return;
      }

      if (!tokenContractAddress || !tokenContractAddress.startsWith('0x') || tokenContractAddress.length !== 42) {
        window.dispatchEvent(
          new CustomEvent('showToast', {
            detail: {
              message: 'No valid token contract from URL. Visit /contract/0x...',
              type: 'error',
            },
          }),
        );
        setIsBuying(false);
        return;
      }

      if (!window.ethereum) {
        window.dispatchEvent(
          new CustomEvent('showToast', {
            detail: {
              message: 'No Web3 wallet detected. Please install MetaMask or Rabby.',
              type: 'error',
            },
          }),
        );
        setIsBuying(false);
        return;
      }

      const flashbotsRPC = 'https://rpc.flashbots.net';
      const provider = new ethers.BrowserProvider(window.ethereum);
      
      const UNISWAP_V2_ROUTER = '0x7a250d5630B4cF539739dF2C5dAcb4c659F2488D';
      
      const routerABI = [
        'function swapExactETHForTokens(uint amountOutMin, address[] calldata path, address to, uint deadline) external payable returns (uint[] memory amounts)',
        'function getAmountsOut(uint amountIn, address[] calldata path) external view returns (uint[] memory amounts)'
      ];
      
      const WETH = '0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2';
      
      const gweiValue = parseFloat(gwei) || 20;
      const gasLimitPerSwap = 250000;
      const gasFeePerTx = (gasLimitPerSwap * gweiValue) / 1e9;

      const walletsToBuy = [];
      const walletsToSkip = [];

      selectedWallets.forEach((wallet) => {
        if (!wallet.privateKey) {
          walletsToSkip.push({ wallet, reason: 'No private key' });
          return;
        }
        const bal = parseFloat(wallet.balance) || 0;
        if (bal <= gasFeePerTx + 0.0001) {
          walletsToSkip.push({ wallet, reason: 'Insufficient balance for gas' });
        } else {
          walletsToBuy.push(wallet);
        }
      });

      walletsToSkip.forEach(({ wallet, reason }) => {
        window.dispatchEvent(
          new CustomEvent('showToast', {
            detail: {
              message: `${wallet.name}: ${reason}, skipping`,
              type: 'error',
            },
          }),
        );
      });

      if (walletsToBuy.length === 0) {
        setIsBuying(false);
        return;
      }

      const purchases = [];
      const totalEthSetting = ethAmountSetting;

      if (!random) {
        walletsToBuy.forEach((wallet) => {
          const ethBalance = parseFloat(wallet.balance) || 0;
          const ethToSpend = Math.min(ethBalance - gasFeePerTx - 0.0001, ethBalance * (accountsPercent / 100));
          if (ethToSpend > 0.0001) {
            purchases.push({
              wallet,
              ethAmount: ethToSpend,
            });
          }
        });
      } else if (method === 'Single') {
        walletsToBuy.forEach((wallet) => {
          const balance = parseFloat(wallet.balance) || 0;
          const ethToSpend = Math.min(totalEthSetting, balance - gasFeePerTx - 0.0001);
          
          if (ethToSpend > 0.0001) {
            purchases.push({
              wallet,
              ethAmount: ethToSpend,
            });
          }
        });
      } else {
        if (totalEthSetting <= 0) {
          window.dispatchEvent(
            new CustomEvent('showToast', {
              detail: { message: 'ETH Amount must be > 0 for Add method', type: 'error' },
            }),
          );
          setIsBuying(false);
          return;
        }

        const portions = createRandomPartition(totalEthSetting, walletsToBuy.length);
        
        walletsToBuy.forEach((wallet, idx) => {
          const portion = portions[idx];
          const balance = parseFloat(wallet.balance) || 0;
          const ethToSpend = Math.min(portion, balance - gasFeePerTx - 0.0001);
          
          if (ethToSpend > 0.0001) {
            purchases.push({
              wallet,
              ethAmount: ethToSpend,
            });
          }
        });
      }

      if (purchases.length === 0) {
        window.dispatchEvent(
          new CustomEvent('showToast', {
            detail: { message: 'No wallets have sufficient balance', type: 'error' },
          }),
        );
        setIsBuying(false);
        return;
      }

      window.dispatchEvent(
        new CustomEvent('showToast', {
          detail: {
            message: `Preparing bundle buy for ${purchases.length} wallet(s)...`,
            type: 'success',
          },
        }),
      );

      const router = new ethers.Contract(UNISWAP_V2_ROUTER, routerABI, provider);
      const bundleTransactions = [];
      const currentBlock = await provider.getBlockNumber();
      const deadline = Math.floor(Date.now() / 1000) + 60 * 20;

      for (const purchase of purchases) {
        try {
          const signer = new ethers.Wallet(purchase.wallet.privateKey, provider);
          const nonce = await provider.getTransactionCount(purchase.wallet.address, 'latest');
          
          const path = [WETH, tokenContractAddress];
          const amountIn = ethers.parseEther(purchase.ethAmount.toFixed(8));
          
          const amountsOut = await router.getAmountsOut(amountIn, path);
          const amountOutMin = (amountsOut[1] * 995n) / 1000n;

          const txData = router.interface.encodeFunctionData('swapExactETHForTokens', [
            amountOutMin,
            path,
            purchase.wallet.address,
            deadline
          ]);

          const tx = {
            to: UNISWAP_V2_ROUTER,
            value: amountIn,
            data: txData,
            gasLimit: gasLimitPerSwap,
            gasPrice: ethers.parseUnits((gweiValue * 1.1).toFixed(2), 'gwei'),
            nonce: nonce,
            chainId: 1
          };

          const signedTx = await signer.signTransaction(tx);
          bundleTransactions.push({
            signedTransaction: signedTx,
            wallet: purchase.wallet,
            ethAmount: purchase.ethAmount
          });

        } catch (error) {
          console.error(`Failed to prepare transaction for ${purchase.wallet.name}:`, error);
          window.dispatchEvent(
            new CustomEvent('showToast', {
              detail: {
                message: `Failed to prepare ${purchase.wallet.name}: ${error.message}`,
                type: 'error',
              },
            }),
          );
        }
      }

      if (bundleTransactions.length === 0) {
        window.dispatchEvent(
          new CustomEvent('showToast', {
            detail: { message: 'Failed to prepare any transactions', type: 'error' },
          }),
        );
        setIsBuying(false);
        return;
      }

      window.dispatchEvent(
        new CustomEvent('showToast', {
          detail: {
            message: `Submitting bundle of ${bundleTransactions.length} transactions to Flashbots...`,
            type: 'success',
          },
        }),
      );

      try {
        const bundleParams = {
          jsonrpc: '2.0',
          id: 1,
          method: 'eth_sendBundle',
          params: [
            {
              txs: bundleTransactions.map(tx => tx.signedTransaction),
              blockNumber: '0x' + (currentBlock + 1).toString(16),
              minTimestamp: 0,
              maxTimestamp: Math.floor(Date.now() / 1000) + 120
            }
          ]
        };

        const response = await fetch(flashbotsRPC, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(bundleParams)
        });

        const result = await response.json();

        if (result.error) {
          throw new Error(result.error.message || 'Bundle submission failed');
        }

        window.dispatchEvent(
          new CustomEvent('showToast', {
            detail: {
              message: `Bundle submitted successfully! Bundle hash: ${result.result?.bundleHash || 'pending'}`,
              type: 'success',
            },
          }),
        );

        const purchaseEvents = bundleTransactions.map(tx => ({
          walletId: tx.wallet.id,
          walletName: tx.wallet.name,
          ethSpent: tx.ethAmount,
          tokensBought: tx.ethAmount / tokenPrice,
        }));

        window.dispatchEvent(
          new CustomEvent('tokensPurchased', {
            detail: { purchases: purchaseEvents, tokenPrice },
          }),
        );

        const totalEth = bundleTransactions.reduce((sum, tx) => sum + tx.ethAmount, 0);
        const totalTokens = totalEth / tokenPrice;

        window.dispatchEvent(
          new CustomEvent('showToast', {
            detail: {
              message: `Bundle buy: ${totalTokens.toFixed(4)} tokens for ${totalEth.toFixed(4)} ETH across ${bundleTransactions.length} wallets`,
              type: 'success',
            },
          }),
        );

        if (onBuyClick) onBuyClick();

      } catch (bundleError) {
        console.error('Bundle submission error:', bundleError);
        window.dispatchEvent(
          new CustomEvent('showToast', {
            detail: {
              message: `Bundle failed: ${bundleError.message}. All transactions reverted.`,
              type: 'error',
            },
          }),
        );
      }

    } catch (error) {
      console.error('Buy error:', error);
      window.dispatchEvent(
        new CustomEvent('showToast', {
          detail: {
            message: `Buy failed: ${error.message || 'Unknown error'}`,
            type: 'error',
          },
        }),
      );
    } finally {
      setIsBuying(false);
    }
  }, [isBuying, wallets, gwei, accountsPercent, tokenPrice, onBuyClick, random, ethAmountSetting, method, tokenContractAddress]);

  // ====== Double-key shortcuts ======
  useEffect(() => {
    const DOUBLE_KEY_WINDOW = 300;
    let lastKey = null;
    let lastTime = 0;

    const handleKeyDown = (e) => {
      const now = Date.now();
      const key = e.key.toLowerCase();

      if (key === lastKey && now - lastTime <= DOUBLE_KEY_WINDOW) {
        if (key === 'b') {
          handleBundleBuy();
        }
        if (key === 's') {
          handleSingleSell();
        } else if (key === 'd' && onClearSelection) {
          onClearSelection();
        }
        lastKey = null;
        lastTime = 0;
      } else {
        lastKey = key;
        lastTime = now;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleBundleBuy, handleSingleSell, onClearSelection]);

  const handleBot = () => console.log('Bot clicked');
  const handleFixed = () => console.log('Fixed clicked');
  const handleCancel = () => console.log('Cancel clicked');

  return (
    <div>
      <div className="card mb-4 sticky-top align-top bg-white rounded-lg shadow-sm p-4">
        <div className="flex justify-between items-center mb-4">
          <h2 className="text-lg font-semibold">Action</h2>
          <div className="flex gap-2">
            <button
              onClick={handleDeposit}
              className="bg-blue-600 text-white px-4 py-1.5 rounded-md text-sm font-medium hover:bg-blue-700 transition-colors"
            >
              DEPOSIT
            </button>
            <button
              onClick={handleRefresh}
              className="bg-blue-600 text-white px-4 py-1.5 rounded-md text-sm font-medium hover:bg-blue-700 transition-colors"
            >
              REFRESH
            </button>
          </div>
        </div>

        <div className="flex items-center gap-4 mb-4">
          {ogRouter ? (
            <div className="flex items-center gap-2">
              <label className="text-xs text-gray-500">Slippage</label>
              <input
                type="text"
                value={slippage}
                onChange={(e) => setSlippage(e.target.value)}
                className="border border-gray-300 focus:outline-none rounded px-2 py-1 w-16 text-sm"
              />
              <input
                type="text"
                value={slippagePercent}
                onChange={(e) => setSlippagePercent(e.target.value)}
                className="border border-gray-300 focus:outline-none rounded px-2 py-1 w-16 text-sm"
              />
            </div>
          ) : null}
          <label className="flex items-center gap-2 cursor-pointer ml-auto">
            <input
              type="checkbox"
              checked={ogRouter}
              onChange={(e) => setOgRouter(e.target.checked)}
              className="w-4 h-4 rounded border-gray-300 text-red-600 focus:outline-none"
              style={ogRouter ? { accentColor: '#dc2626' } : {}}
            />
            <span className="text-sm text-gray-600">OG Router</span>
          </label>
        </div>

        <div className="flex items-center mb-4 gap-1">
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={autoBuy}
              onChange={(e) => setAutoBuy(e.target.checked)}
              className="w-4 h-4 rounded border-gray-300"
            />
            <span className="text-sm">
              Auto Buy({autoBuy ? autoBuyCountdown : 0})
            </span>
          </label>
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              className="w-4 h-4 rounded border-gray-300"
            />
            <span className="text-sm">M</span>
          </label>
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={autoSell}
              onChange={(e) => setAutoSell(e.target.checked)}
              className="w-4 h-4 rounded border-gray-300"
            />
            <span className="text-sm">
              Auto Sell({autoSell ? autoSellCountdown : 0})
            </span>
          </label>
          <input
            type="text"
            value={sellWalletAddress}
            onChange={(e) => setSellWalletAddress(e.target.value)}
            placeholder="Sell Destination Wallet Address"
            className="border border-gray-300 rounded px-2 py-1 text-sm flex-1 text-gray-500 focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-5 gap-2 mb-4">
          <button
            onClick={handleBundleBuy}
            disabled={isBuying}
            className="bg-blue-600 text-white py-2 rounded-md font-medium hover:bg-blue-700 transition-colors text-sm disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {isBuying ? (
              <svg className="w-4 h-4 mx-auto animate-spin" viewBox="0 0 24 24">
                <circle
                  className="opacity-25"
                  cx="12"
                  cy="12"
                  r="10"
                  stroke="currentColor"
                  strokeWidth="4"
                  fill="none"
                />
                <path
                  className="opacity-75"
                  fill="currentColor"
                  d="M4 12a8 8 0 018-8v4l3-3-3-3v4a8 8 0 100 16v-4l-3 3 3 3v-4a8 8 0 01-8-8z"
                />
              </svg>
            ) : (
              'Bundle Buy'
            )}
          </button>
          {ogRouter ? (
            <button
              onClick={handleBot}
              className="bg-blue-600 text-white py-2 rounded-md font-medium hover:bg-blue-700 transition-colors text-sm"
            >
              BOT
            </button>
          ) : (
            <button
              onClick={handleBot}
              className="bg-blue-600 text-white py-2 rounded-md font-medium hover:bg-blue-700 transition-colors text-sm"
            >
              MIXED
            </button>
          )}
          {ogRouter ? (
            <button
              onClick={handleSingleSell}
              disabled={isSelling}
              className="bg-blue-600 text-white py-2 rounded-md font-medium hover:bg-blue-700 transition-colors text-sm disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {isSelling ? (
                <svg className="w-4 h-4 mx-auto animate-spin" viewBox="0 0 24 24">
                  <circle
                    className="opacity-25"
                    cx="12"
                    cy="12"
                    r="10"
                    stroke="currentColor"
                    strokeWidth="4"
                    fill="none"
                  />
                  <path
                    className="opacity-75"
                    fill="currentColor"
                    d="M4 12a8 8 0 018-8v4l3-3-3-3v4a8 8 0 100 16v-4l-3 3 3 3v-4a8 8 0 01-8-8z"
                  />
                </svg>
              ) : (
                'Single Sell'
              )}
            </button>
          ) : (
            <button
              onClick={handleSingleSell}
              className="bg-blue-600 text-white py-2 rounded-md font-medium hover:bg-blue-700 transition-colors text-sm"
            >
              FIXED
            </button>
          )}
          {ogRouter ? (
            <button
              onClick={handleFixed}
              className="bg-blue-600 text-white py-2 rounded-md font-medium hover:bg-blue-700 transition-colors text-sm"
            >
              FIXED
            </button>
          ) : (
            <button
              onClick={handleFixed}
              className="bg-blue-600 text-white py-2 rounded-md font-medium hover:bg-blue-700 transition-colors text-sm"
            >
              FX2
            </button>
          )}
          <button
            onClick={handleCancel}
            className="bg-blue-600 text-white py-2 rounded-md font-medium hover:bg-blue-700 transition-colors text-sm"
          >
            CANCEL
          </button>
        </div>

        <div className="flex justify-between items-center pt-2 border-t border-gray-100">
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={random}
              onChange={(e) => setRandom(e.target.checked)}
              className="w-4 h-4 rounded border-gray-300"
            />
            <span className="text-sm">Random</span>
          </label>
          <div className="flex items-center gap-1">
            <span className="text-sm text-gray-500">ETH Price:</span>
            <span className="text-sm font-medium text-blue-600">
              {ethPrice}
            </span>
          </div>
          <div className="flex items-center gap-1">
            <span className="text-sm text-gray-500">GWei:</span>
            <span className="text-sm font-medium text-orange-500">
              {gwei}
            </span>
          </div>
          <div className="flex items-center gap-1">
            <span className="text-sm text-gray-500">Block:</span>
            <span className="text-sm font-medium text-blue-600">
              {block}
            </span>
          </div>
        </div>

        {showDepositModal &&
          createPortal(
            <div
              style={{
                position: 'fixed',
                top: 0,
                left: 0,
                right: 0,
                bottom: 0,
                backgroundColor: 'rgba(0, 0, 0, 0.7)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                zIndex: 99999,
              }}
            >
              <div
                className="bg-white rounded-xl shadow-xl relative"
                style={{
                  width: '500px',
                  maxHeight: '70vh',
                  display: 'flex',
                  flexDirection: 'column',
                }}
              >
                <button
                  onClick={() => setShowDepositModal(false)}
                  className="absolute bg-blue-600 text-white rounded-full w-8 h-8 flex items-center justify-center hover:bg-blue-700 text-xl font-bold"
                  style={{ top: '-12px', right: '-12px', zIndex: 10 }}
                >
                  ×
                </button>

                <div className="p-6 border-b border-gray-200">
                  <h3 className="text-xl font-semibold text-center mb-4">
                    Deposit
                  </h3>
                  <div className="flex items-center gap-4">
                    <label className="text-sm font-medium text-gray-700 whitespace-nowrap">
                      Amount (ETH):
                    </label>
                    <input
                      type="text"
                      value={globalDepositAmount}
                      onChange={(e) => handleGlobalDepositChange(e.target.value)}
                      className="flex-1 border border-gray-300 rounded-lg px-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      placeholder="Enter amount to deposit to all wallets"
                    />
                  </div>
                </div>

                <div
                  className="flex-1 overflow-y-auto p-6"
                  style={{ maxHeight: 'calc(70vh - 220px)' }}
                >
                  {subWallets.length === 0 ? (
                    <p className="text-gray-500 text-center py-8">
                      No sub-wallets found
                    </p>
                  ) : (
                    <div className="space-y-4">
                      {subWallets.map((wallet) => (
                        <div
                          key={wallet.id}
                          className="flex items-center gap-4"
                        >
                          <label
                            className="text-sm font-medium text-gray-700"
                            style={{ minWidth: '60px' }}
                          >
                            {wallet.name}
                          </label>
                          <input
                            type="text"
                            value={depositAmounts[wallet.id] || '0'}
                            onChange={(e) =>
                              handleDepositAmountChange(
                                wallet.id,
                                e.target.value,
                              )
                            }
                            className="flex-1 border border-gray-300 rounded-lg px-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                            placeholder="0.0"
                          />
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="p-6 border-t border-gray-200 flex justify-center gap-4">
                  <button
                    onClick={() => setShowDepositModal(false)}
                    className="px-8 py-2 border border-gray-300 text-gray-700 rounded-lg font-medium hover:bg-gray-50 transition-colors"
                  >
                    CANCEL
                  </button>
                  <button
                    onClick={handleDepositSubmit}
                    className="px-8 py-2 bg-blue-600 text-white rounded-lg font-medium hover:bg-blue-700 transition-colors"
                  >
                    DEPOSIT
                  </button>
                </div>
              </div>
            </div>,
            document.body,
          )}
      </div>
    </div>
  );
};

export default Action;