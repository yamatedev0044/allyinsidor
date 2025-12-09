// src/components/SubWallet.js
import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { ethers } from 'ethers';

const createRealWallet = () => {
  const wallet = ethers.Wallet.createRandom();
  return {
    address: wallet.address,
    privateKey: wallet.privateKey,
  };
};

const SubWallet = ({
  walletAddress,
  onWalletsChange,
  hoveredWalletId,
  onWalletHover,
  currentGwei,
  onDepositRequest,
  onClearSelection, // NEW: parent can receive a clear-selection function
}) => {
  const [wallets, setWallets] = useState(() => {
    const saved = localStorage.getItem('subWallets');
    if (saved) {
      const parsed = JSON.parse(saved);
      const fixed = parsed.map((w) => {
        if (w.name === 'Wallet') {
          return { ...w, privateKey: '' };
        }
        if (!w.address || w.address.length < 42 || !w.privateKey) {
          const newWallet = createRealWallet();
          return {
            ...w,
            address: newWallet.address,
            privateKey: newWallet.privateKey,
          };
        }
        return w;
      });
      if (JSON.stringify(fixed) !== saved) {
        localStorage.setItem('subWallets', JSON.stringify(fixed));
      }
      return fixed;
    }
    return [];
  });

  const [showModal, setShowModal] = useState(false);
  const [showMultiModal, setShowMultiModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [showDeletesModal, setShowDeletesModal] = useState(false);
  const [showWithdrawModal, setShowWithdrawModal] = useState(false);
  const [showCollectModal, setShowCollectModal] = useState(false);
  const [collectAddress, setCollectAddress] = useState('');
  const [editingWallet, setEditingWallet] = useState(null);
  const [walletToDelete, setWalletToDelete] = useState(null);
  const [editWalletName, setEditWalletName] = useState('');
  const [newWalletName, setNewWalletName] = useState('');
  const [newWalletKey, setNewWalletKey] = useState('');
  const [multiCreateCount, setMultiCreateCount] = useState(5);
  const [isInitialized, setIsInitialized] = useState(false);
  const [toasts, setToasts] = useState([]);
  const [selectCount, setSelectCount] = useState(1);
  const [withdrawingWalletIds, setWithdrawingWalletIds] = useState([]);

  const truncateAddress = (addr) =>
    addr ? `${addr.substring(0, 4)}...${addr.substring(addr.length - 4)}` : '';

  const getNextACNumber = () => {
    const acNames = wallets
      .map((w) => w.name)
      .filter((n) => /^AC-\d+$/.test(n))
      .map((n) => parseInt(n.replace('AC-', ''), 10));
    return acNames.length === 0 ? 1 : Math.max(...acNames) + 1;
  };

  const fetchBalance = async (address) => {
    try {
      const res = await fetch('https://ethereum.publicnode.com', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          jsonrpc: '2.0',
          method: 'eth_getBalance',
          params: [address, 'latest'],
          id: 1,
        }),
      });
      const data = await res.json();
      const balance = data.result
        ? (parseInt(data.result, 16) / 1e18).toFixed(4)
        : '0.0000';
      return balance;
    } catch (e) {
      console.error('Error fetching balance for', address, ':', e);
      return '0.0000';
    }
  };

  const handleDepositComplete = (depositsToMake, totalDeposit, totalGasFee) => {
    setWallets((prev) => {
      const updated = prev.map((w) => {
        if (w.name === 'Wallet') {
          const currentBalance = parseFloat(w.balance);
          const newBalance = currentBalance - totalDeposit - totalGasFee;
          return { ...w, balance: newBalance.toFixed(4) };
        }
        const deposit = depositsToMake.find((d) => d.walletId === w.id);
        if (deposit) {
          const currentBalance = parseFloat(w.balance);
          const newBalance = currentBalance + deposit.amount;
          return { ...w, balance: newBalance.toFixed(4) };
        }
        return w;
      });
      return updated;
    });
  };

  useEffect(() => {
    const handleToastEvent = (event) => {
      addToast(event.detail.message, event.detail.type);
    };
    window.addEventListener('showToast', handleToastEvent);
    return () => window.removeEventListener('showToast', handleToastEvent);
  }, []);

  useEffect(() => {
    if (onDepositRequest) {
      onDepositRequest(handleDepositComplete);
    }
  }, [onDepositRequest]);

  useEffect(() => {
    const handleSettingsChange = (event) => {
      const settings = event.detail;
      if (settings.selectCount) {
        const count = parseInt(settings.selectCount, 10);
        if (!isNaN(count) && count >= 1 && count <= 5) {
          setSelectCount(count);
        }
      }
    };
    const savedSettings = sessionStorage.getItem('settings');
    if (savedSettings) {
      try {
        const settings = JSON.parse(savedSettings);
        if (settings.selectCount) {
          const count = parseInt(settings.selectCount, 10);
          if (!isNaN(count) && count >= 1 && count <= 5) {
            setSelectCount(count);
          }
        }
      } catch (e) {
        console.error('Failed to parse settings:', e);
      }
    }
    window.addEventListener('settingsChanged', handleSettingsChange);
    return () => window.removeEventListener('settingsChanged', handleSettingsChange);
  }, []);

  useEffect(() => {
    if (isInitialized) {
      localStorage.setItem('subWallets', JSON.stringify(wallets));
      if (onWalletsChange) onWalletsChange(wallets);
    }
  }, [wallets, isInitialized, onWalletsChange]);

  useEffect(() => {
    if (!walletAddress) {
      setIsInitialized(true);
      return;
    }
    const initializeWallets = async () => {
      const saved = localStorage.getItem('subWallets');
      if (!saved || JSON.parse(saved).length === 0) {
        const balance = await fetchBalance(walletAddress);
        const initialWallets = [
          {
            id: 1,
            selected: false,
            name: 'Wallet',
            address: walletAddress,
            balance,
            tokenBalance: '0',
            privateKey: '',
          },
        ];
        setWallets(initialWallets);
        setIsInitialized(true);
        if (onWalletsChange) onWalletsChange(initialWallets);
      } else {
        const parsedWallets = JSON.parse(saved);
        const mainWalletIndex = parsedWallets.findIndex(
          (w) => w.name === 'Wallet',
        );
        if (mainWalletIndex !== -1) {
          parsedWallets[mainWalletIndex] = {
            ...parsedWallets[mainWalletIndex],
            address: walletAddress,
            privateKey: '',
          };
        } else {
          parsedWallets.unshift({
            id:
              parsedWallets.length > 0
                ? Math.max(...parsedWallets.map((w) => w.id)) + 1
                : 1,
            selected: false,
            name: 'Wallet',
            address: walletAddress,
            balance: '0.0000',
            tokenBalance: '0',
            privateKey: '',
          });
        }
        const walletsWithBalances = await Promise.all(
          parsedWallets.map(async (w) => ({
            ...w,
            balance: await fetchBalance(w.address),
          })),
        );
        setWallets(walletsWithBalances);
        setIsInitialized(true);
        if (onWalletsChange) onWalletsChange(walletsWithBalances);
      }
    };
    initializeWallets();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [walletAddress]);

  const hasSelectedWallets = wallets.some((w) => w.selected);
  const allSelected = wallets.length > 0 && wallets.every((w) => w.selected);
  const selectedWallets = wallets.filter((w) => w.selected);
  const mainWalletIsSelected = selectedWallets.some((w) => w.name === 'Wallet');

  const totalSubWalletBalance = useMemo(
    () =>
      wallets
        .filter((w) => w.name !== 'Wallet')
        .reduce((sum, w) => sum + (parseFloat(w.balance) || 0), 0)
        .toFixed(4),
    [wallets],
  );

  const toggleWalletSelection = (id) => {
    const clickedIndex = wallets.findIndex((w) => w.id === id);
    if (clickedIndex === -1) return;
    const clickedWallet = wallets[clickedIndex];
    const newSelectedState = !clickedWallet.selected;
    setWallets((prev) => {
      const updated = [...prev];
      updated[clickedIndex] = {
        ...updated[clickedIndex],
        selected: newSelectedState,
      };
      if (newSelectedState && selectCount > 1) {
        for (
          let i = 1;
          i < selectCount && clickedIndex + i < updated.length;
          i++
        ) {
          updated[clickedIndex + i] = {
            ...updated[clickedIndex + i],
            selected: true,
          };
        }
      } else if (!newSelectedState && selectCount > 1) {
        for (
          let i = 1;
          i < selectCount && clickedIndex + i < updated.length;
          i++
        ) {
          updated[clickedIndex + i] = {
            ...updated[clickedIndex + i],
            selected: false,
          };
        }
      }
      return updated;
    });
  };

  const toggleSelectAll = () =>
    setWallets((prev) => prev.map((w) => ({ ...w, selected: !allSelected })));

  // Clear-selection function to be used when D key is pressed twice
  const clearSelection = useCallback(() => {
    setWallets((prev) => prev.map((w) => ({ ...w, selected: false })));
  }, []);

  // Expose clearSelection to parent so Action can call it
  useEffect(() => {
    if (onClearSelection) {
      onClearSelection(clearSelection);
    }
  }, [onClearSelection, clearSelection]);

  const handleWithdraw = () => {
    setShowWithdrawModal(true);
  };

  const addToast = (message, type = 'error') => {
    const toastId = Date.now();
    setToasts((prev) => [...prev, { id: toastId, message, type }]);
    setTimeout(
      () => setToasts((prev) => prev.filter((t) => t.id !== toastId)),
      5000,
    );
  };
  
  const handleWithdrawSubmit = async () => {
    setShowWithdrawModal(false);

    const gweiValue = parseFloat(currentGwei) || 20;
    const gasLimit = 21000;
    const gasFeePerTx = (gasLimit * gweiValue) / 1e9;

    const mainWallet = wallets.find(w => w.name === 'Wallet');
    if (!mainWallet) {
      addToast('Main wallet not found', 'error');
      return;
    }

    const walletsToWithdraw = selectedWallets.filter(w => {
      if (w.name === 'Wallet') return false;
      if (!w.privateKey) return false;
      const balance = parseFloat(w.balance);
      return balance > gasFeePerTx + 0.00001;
    });

    if (walletsToWithdraw.length === 0) {
      addToast('No sub-wallets have sufficient balance to withdraw', 'error');
      return;
    }

    if (!window.ethereum) {
      addToast('No Web3 wallet detected. Please install MetaMask or Rabby.', 'error');
      return;
    }

    try {
      addToast(
        `Withdrawing from ${walletsToWithdraw.length} sub-wallet(s) to main wallet...`,
        'success'
      );

      let totalCollected = 0;
      let successCount = 0;
      let failCount = 0;

      for (const wallet of walletsToWithdraw) {
        try {
          // mark as withdrawing for spinner
          setWithdrawingWalletIds(prev => [...prev, wallet.id]);

          const balance = parseFloat(wallet.balance);
          const amountToSend = balance - gasFeePerTx - 0.00001;

          if (amountToSend <= 0) {
            console.log(`Skipping ${wallet.name} - insufficient balance after gas`);
            failCount++;
            setWithdrawingWalletIds(prev => prev.filter(id => id !== wallet.id));
            continue;
          }

          const provider = new ethers.BrowserProvider(window.ethereum);
          const signer = new ethers.Wallet(wallet.privateKey, provider);
          const nonce = await provider.getTransactionCount(wallet.address, 'latest');

          const tx = {
            to: mainWallet.address,
            value: ethers.parseEther(amountToSend.toFixed(8)),
            gasLimit: gasLimit,
            gasPrice: ethers.parseUnits(gweiValue.toFixed(2), 'gwei'),
            nonce: nonce
          };

          const txResponse = await signer.sendTransaction(tx);
          console.log(`Withdrawn from ${wallet.name}: ${txResponse.hash}`);

          totalCollected += amountToSend;
          successCount++;

          setWallets(prev =>
            prev.map(w =>
              w.id === wallet.id ? { ...w, balance: '0.0000' } : w
            )
          );

          await new Promise(resolve => setTimeout(resolve, 1000));
        } catch (txError) {
          console.error(`Failed to withdraw from ${wallet.name}:`, txError);
          failCount++;
        } finally {
          // unmark withdrawing
          setWithdrawingWalletIds(prev => prev.filter(id => id !== wallet.id));
        }
      }

      if (successCount > 0) {
        addToast(
          `Successfully withdrew ${totalCollected.toFixed(4)} ETH from ${successCount} wallet(s) to main wallet${
            failCount > 0 ? ` (${failCount} failed)` : ''
          }`,
          'success'
        );

        setTimeout(async () => {
          const updated = await Promise.all(
            wallets.map(async (w) => ({
              ...w,
              balance: await fetchBalance(w.address)
            }))
          );
          setWallets(updated);
        }, 5000);
      } else {
        addToast('All withdrawal transactions failed', 'error');
      }
    } catch (error) {
      console.error('Withdrawal error:', error);
      addToast(`Withdrawal failed: ${error.message || 'Unknown error'}`, 'error');
    }
  };

  const handleCollect = () => {
    setCollectAddress('');
    setShowCollectModal(true);
  };

  const handleCollectSubmit = () => {
    if (!collectAddress || !collectAddress.startsWith('0x') || collectAddress.length !== 42) {
      addToast('Please enter a valid destination address', 'error');
      return;
    }
    addToast(
      `Collecting tokens from ${selectedWallets.length} wallet(s) to ${truncateAddress(
        collectAddress
      )}`,
      'success'
    );
    setShowCollectModal(false);
    setCollectAddress('');
  };

  const handleApprove = () => {
    const gasLimit = 50000;
    const gweiValue = currentGwei || 0;
    const estimatedGasFee = (gasLimit * gweiValue) / 1e9;
    const walletsWithBalance = [];
    const walletsWithoutBalance = [];
    selectedWallets.forEach(wallet => {
      const walletBalance = parseFloat(wallet.balance);
      if (walletBalance >= estimatedGasFee) {
        walletsWithBalance.push(wallet);
      } else {
        walletsWithoutBalance.push(wallet);
      }
    });
    if (walletsWithoutBalance.length > 0) {
      addToast(
        'There is not enough balance to send transaction. Please deposit for gas fee.',
        'error'
      );
    }
    if (walletsWithBalance.length > 0) {
      addToast(`Approved ${walletsWithBalance.length} wallet(s) successfully`, 'success');
    }
  };

  const handleDeletes = () => {
    if (selectedWallets.length === 0) return;
    setWalletToDelete({ multiple: true, wallets: selectedWallets });
    setShowDeletesModal(true);
  };

  const handleLaunch = () => console.log('Launch clicked');

  const handleCopyAddress = async (address) => {
    try {
      await navigator.clipboard.writeText(address);
      const toastId = Date.now();
      setToasts(prev => [
        ...prev,
        { id: toastId, message: 'Address copied to clipboard', type: 'success' }
      ]);
      setTimeout(() => setToasts(prev => prev.filter(t => t.id !== toastId)), 3000);
    } catch (err) {
      console.error('Failed to copy:', err);
    }
  };

  const handleApproveClick = async (wallet) => {
    const gasLimit = 50000;
    const gweiValue = currentGwei || 0;
    const estimatedGasFee = (gasLimit * gweiValue) / 1e9;
    const walletBalance = parseFloat(wallet.balance);
    if (walletBalance < estimatedGasFee) {
      addToast(
        'There is not enough balance to send transaction. Please deposit for gas fee.',
        'error'
      );
      return;
    }
    console.log('Approve transaction for wallet:', wallet.name);
  };

  const removeToast = (id) => setToasts(prev => prev.filter(t => t.id !== id));

  const handleEditClick = (wallet) => {
    setEditingWallet(wallet);
    setEditWalletName(wallet.name);
    setShowEditModal(true);
  };

  const handleEditSave = () => {
    if (editingWallet && editWalletName.trim()) {
      const trimmedName = editWalletName.trim();
      const nameExists = wallets.some(
        w => w.id !== editingWallet.id && w.name === trimmedName
      );
      if (nameExists) {
        addToast(
          'Account name already exists. Please choose a different name.',
          'error'
        );
        return;
      }
      setWallets(prev =>
        prev.map(w =>
          w.id === editingWallet.id ? { ...w, name: trimmedName } : w
        )
      );
      addToast('Account edit was successful', 'success');
    }
    setShowEditModal(false);
    setEditingWallet(null);
    setEditWalletName('');
  };

  const handleDeleteClick = (wallet) => {
    setWalletToDelete(wallet);
    setShowDeleteModal(true);
  };

  const handleConfirmDelete = () => {
    if (walletToDelete) {
      if (walletToDelete.multiple) {
        const idsToDelete = new Set(walletToDelete.wallets.map(w => w.id));
        setWallets(prev => prev.filter(w => !idsToDelete.has(w.id)));
        addToast(
          `${walletToDelete.wallets.length} account(s) deleted successfully`,
          'success'
        );
      } else {
        setWallets(prev => prev.filter(w => w.id !== walletToDelete.id));
        addToast('Account deleted successfully', 'success');
      }
    }
    setShowDeleteModal(false);
    setShowDeletesModal(false);
    setWalletToDelete(null);
  };

  const handleCancelDelete = () => {
    setShowDeleteModal(false);
    setShowDeletesModal(false);
    setWalletToDelete(null);
  };

  const getTimestamp = () => {
    const now = new Date();
    return `${now.getFullYear()}${String(now.getMonth() + 1).padStart(
      2,
      '0'
    )}${String(now.getDate()).padStart(2, '0')}${String(
      now.getHours()
    ).padStart(2, '0')}${String(now.getMinutes()).padStart(2, '0')}${String(
      now.getSeconds()
    ).padStart(2, '0')}`;
  };

  const handleExport = () => {
    const mainWallet = wallets.find(w => w.name === 'Wallet');
    const userAddress = mainWallet ? mainWallet.address : walletAddress || '';
    const subs = wallets.filter(w => w.name !== 'Wallet');
    if (!subs.length) {
      alert('No sub-wallets to export');
      return;
    }
    const data = subs.map(w => ({
      user: userAddress,
      name: w.name,
      network: 'main',
      address: w.address,
      privateKey: w.privateKey || '',
      isMain: false
    }));
    const filename = `${getTimestamp()}-${subs.length}-main-${userAddress}-accounts.json`;
    const blob = new Blob([JSON.stringify(data, null, 2)], {
      type: 'application/json'
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleImport = () => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json';
    input.onchange = async (e) => {
      const file = e.target.files[0];
      if (!file) return;
      try {
        const text = await file.text();
        const imported = JSON.parse(text);
        const arr = Array.isArray(imported) ? imported : [imported];
        let maxId = wallets.length > 0 ? Math.max(...wallets.map(w => w.id)) : 0;
        const newWallets = await Promise.all(
          arr.map(async (item, i) => ({
            id: maxId + i + 1,
            selected: false,
            name: item.name || `Imported-${i + 1}`,
            address: item.address,
            balance: await fetchBalance(item.address),
            privateKey: item.privateKey || '',
            tokenBalance: '0'
          }))
        );
        setWallets(prev => {
          const existing = new Set(prev.map(w => w.address.toLowerCase()));
          return [
            ...prev,
            ...newWallets.filter(w => !existing.has(w.address.toLowerCase()))
          ];
        });
      } catch (err) {
        alert('Failed to import file.');
      }
    };
    input.click();
  };

  const handleAddClick = () => {
    setNewWalletName(`AC-${getNextACNumber()}`);
    setNewWalletKey('');
    setShowModal(true);
  };

  const handleMultiCreate = () => {
    setMultiCreateCount(5);
    setShowMultiModal(true);
  };

  const handleCreateWallet = async () => {
    const newId = wallets.length > 0 ? Math.max(...wallets.map(w => w.id)) + 1 : 1;
    let newAddr, newPrivateKey;
    if (newWalletKey) {
      try {
        const wallet = new ethers.Wallet(newWalletKey);
        newAddr = wallet.address;
        newPrivateKey = wallet.privateKey;
      } catch (error) {
        addToast('Invalid private key format', 'error');
        return;
      }
    } else {
      const newWallet = createRealWallet();
      newAddr = newWallet.address;
      newPrivateKey = newWallet.privateKey;
    }
    const balance = await fetchBalance(newAddr);
    setWallets(prev => [
      ...prev,
      {
        id: newId,
        selected: false,
        name: newWalletName || `AC-${getNextACNumber()}`,
        address: newAddr,
        privateKey: newPrivateKey,
        balance,
        tokenBalance: '0'
      }
    ]);
    setShowModal(false);
    setNewWalletName('');
    setNewWalletKey('');
  };

  const handleMultiCreateSubmit = async () => {
    const count = parseInt(multiCreateCount, 10);
    if (isNaN(count) || count <= 0) return;
    let startNum = getNextACNumber();
    let maxId = wallets.length > 0 ? Math.max(...wallets.map(w => w.id)) : 0;
    const newWallets = [];
    for (let i = 0; i < count; i++) {
      const realWallet = createRealWallet();
      newWallets.push({
        id: maxId + i + 1,
        selected: false,
        name: `AC-${startNum + i}`,
        address: realWallet.address,
        privateKey: realWallet.privateKey,
        balance: '0.0000',
        tokenBalance: '0'
      });
    }
    setWallets(prev => [...prev, ...newWallets]);
    setShowMultiModal(false);
    const updated = await Promise.all(
      newWallets.map(async (w) => ({
        ...w,
        balance: await fetchBalance(w.address)
      }))
    );
    setWallets(prev => {
      const ids = new Set(newWallets.map(w => w.id));
      return [...prev.filter(w => !ids.has(w.id)), ...updated];
    });
  };

  return (
    <div className="card mb-4 sticky-top align-top bg-white rounded-lg shadow-sm p-4">
      <div className="flex justify-between items-center mb-4">
        <div className="flex items-center gap-2">
          <h2 className="text-lg font-semibold">Sub:</h2>
          <span className="text-lg font-semibold">
                {totalSubWalletBalance}
          </span>
        </div>
        <div className="flex items-center gap-2">
          {hasSelectedWallets && (
            <div className="flex items-center gap-1 mr-2">
              <button
                onClick={handleWithdraw}
                className="p-1 hover:bg-gray-100 rounded"
                title="Withdraw"
              >
                <img src="img/Withdraw.svg" alt="Withdraw" className="w-5 h-5" />
              </button>
              <button
                onClick={handleCollect}
                className="p-1 hover:bg-gray-100 rounded"
                title="Collect"
              >
                <img src="img/Collect.svg" alt="Collect" className="w-5 h-5" />
              </button>
              <button
                onClick={handleApprove}
                className="p-1 hover:bg-gray-100 rounded"
                title="Approve"
              >
                <img src="img/Approve.svg" alt="Approve" className="w-5 h-5" />
              </button>
              {!mainWalletIsSelected && (
                <button
                  onClick={handleDeletes}
                  className="p-1 hover:bg-gray-100 rounded"
                  title="Delete"
                >
                  <img src="img/Delete.svg" alt="Delete" className="w-5 h-5" />
                </button>
              )}
            </div>
          )}
          <button
            onClick={handleLaunch}
            className="bg-blue-600 text-white px-4 py-2 rounded-md font-medium hover:bg-blue-700 transition-colors text-sm"
          >
            LAUNCH
          </button>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full">
          <thead>
            <tr className="border-b border-gray-200">
              <th className="text-left py-2 px-2 w-10">
                <input
                  type="checkbox"
                  className="w-4 h-4 rounded border-gray-300 text-blue-600"
                  checked={allSelected}
                  onChange={toggleSelectAll}
                />
              </th>
              <th className="text-left py-2 px-2 font-medium text-gray-500 text-sm">
                Name
              </th>
              <th className="text-left py-2 px-2 font-medium text-gray-500 text-sm">
                Address
              </th>
              <th className="text-left py-2 px-2 font-medium text-gray-500 text-sm">
                Balance
              </th>
              <th className="text-left py-2 px-2 font-medium text-gray-500 text-sm">
                Function
              </th>
            </tr>
          </thead>
          <tbody>
            {wallets.map((wallet) => (
              <tr
                key={wallet.id}
                className={`border-b border-gray-100 ${
                  wallet.selected
                    ? 'bg-blue-50'
                    : hoveredWalletId === wallet.id
                    ? 'bg-green-50'
                    : 'hover:bg-gray-50'
                }`}
                style={{ height: '60px' }}
                onMouseEnter={() => onWalletHover && onWalletHover(wallet.id)}
                onMouseLeave={() => onWalletHover && onWalletHover(null)}
              >
                <td className="px-2">
                  <input
                    type="checkbox"
                    checked={wallet.selected}
                    onChange={() => toggleWalletSelection(wallet.id)}
                    className="w-4 h-4 rounded border-gray-300 text-blue-600"
                  />
                </td>
                <td className="px-2 text-gray-700 text-sm">{wallet.name}</td>
                <td
                  className="px-2 font-mono text-sm text-blue-600 cursor-pointer hover:text-blue-800"
                  onClick={() => handleCopyAddress(wallet.address)}
                  title="Click to copy"
                >
                  {truncateAddress(wallet.address)}
                </td>
                <td className="px-2 text-gray-700 text-sm">{wallet.balance}</td>
                <td className="px-2">
                  {wallet.name === 'Wallet' ? (
                    <button
                      onClick={() => handleApproveClick(wallet)}
                      className="p-1 hover:bg-gray-100 rounded"
                    >
                      <img
                        src="img/Approve.svg"
                        alt="Approve"
                        className="w-5 h-5"
                      />
                    </button>
                  ) : (
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => handleApproveClick(wallet)}
                        className="p-1 hover:bg-gray-100 rounded"
                        title="Approve"
                      >
                        <img
                          src="img/Approve.svg"
                          alt="Approve"
                          className="w-5 h-5"
                        />
                      </button>
                      <button
                        onClick={() => handleEditClick(wallet)}
                        className="p-1 hover:bg-gray-100 rounded"
                        title="Edit"
                      >
                        <img src="img/Edit.svg" alt="Edit" className="w-5 h-5" />
                      </button>
                      <div className="flex items-center">
                        <button
                          onClick={() => handleDeleteClick(wallet)}
                          className="p-1 hover:bg-gray-100 rounded"
                          title="Delete"
                          disabled={withdrawingWalletIds.includes(wallet.id)}
                        >
                          <img
                            src="img/Delete.svg"
                            alt="Delete"
                            className="w-5 h-5"
                          />
                        </button>
                        {withdrawingWalletIds.includes(wallet.id) && (
                          <svg
                            className="w-4 h-4 ml-1 text-blue-600 animate-spin"
                            viewBox="0 0 24 24"
                          >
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
                        )}
                      </div>
                    </div>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="flex gap-2 mt-4">
        <button
          onClick={handleImport}
          className="bg-blue-600 text-white px-4 py-2 rounded-md font-medium hover:bg-blue-700 transition-colors text-sm"
        >
          IMPORT
        </button>
        <button
          onClick={handleExport}
          className="bg-blue-600 text-white px-4 py-2 rounded-md font-medium hover:bg-blue-700 transition-colors text-sm"
        >
          EXPORT
        </button>
        <button
          onClick={handleMultiCreate}
          className="bg-blue-600 text-white px-4 py-2 rounded-md font-medium hover:bg-blue-700 transition-colors text-sm"
        >
          MULTI-CREATE
        </button>
        <button
          onClick={handleAddClick}
          className="bg-blue-600 text-white px-4 py-2 rounded-md font-medium hover:bg-blue-700 transition-colors text-sm"
        >
          ADD WALLET
        </button>
      </div>

      {showWithdrawModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl shadow-xl p-6 w-96 relative">
            <button
              onClick={() => setShowWithdrawModal(false)}
              className="absolute -top-3 -right-3 bg-blue-600 text-white rounded-full w-8 h-8 flex items-center justify-center hover:bg-blue-700 text-xl font-bold"
            >
              ×
            </button>
            <h2 className="text-xl font-semibold text-center mb-6">
              Withdraw to Main Wallet
            </h2>
            <p className="text-gray-600 text-center mb-6">
              This will withdraw all ETH from{' '}
              {selectedWallets.filter(w => w.name !== 'Wallet').length} selected
              sub-wallet(s) to your main wallet.
            </p>
            <div className="flex justify-end gap-3">
              <button
                onClick={() => setShowWithdrawModal(false)}
                className="px-6 py-2 border border-blue-600 text-blue-600 rounded-lg hover:bg-blue-50 transition-colors font-medium"
              >
                CANCEL
              </button>
              <button
                onClick={handleWithdrawSubmit}
                className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors font-medium"
              >
                WITHDRAW
              </button>
            </div>
          </div>
        </div>
      )}

      {showCollectModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl shadow-xl p-6 w-96 relative">
            <button
              onClick={() => setShowCollectModal(false)}
              className="absolute -top-3 -right-3 bg-blue-600 text-white rounded-full w-8 h-8 flex items-center justify-center hover:bg-blue-700 text-xl font-bold"
            >
              ×
            </button>
            <h2 className="text-xl font-semibold text-center mb-6">
              Collect Tokens
            </h2>
            <div>
              <label className="block text-gray-700 text-sm font-medium mb-1">
                To
              </label>
              <input
                type="text"
                value={collectAddress}
                onChange={(e) => setCollectAddress(e.target.value)}
                placeholder="Destination"
                className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div className="flex justify-end gap-3 mt-6">
              <button
                onClick={() => setShowCollectModal(false)}
                className="px-6 py-2 border border-blue-600 text-blue-600 rounded-lg hover:bg-blue-50 transition-colors font-medium"
              >
                CANCEL
              </button>
              <button
                onClick={handleCollectSubmit}
                className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors font-medium"
              >
                COLLECT
              </button>
            </div>
          </div>
        </div>
      )}

      {showModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl shadow-xl p-6 w-96 relative">
            <button
              onClick={() => setShowModal(false)}
              className="absolute -top-3 -right-3 bg-blue-600 text-white rounded-full w-8 h-8 flex items-center justify-center hover:bg-blue-700 text-xl font-bold"
            >
              ×
            </button>
            <h2 className="text-xl font-semibold text-center mb-6">
              Create Sub Account
            </h2>
            <div className="space-y-4">
              <div>
                <label className="block text-gray-700 text-sm font-medium mb-1">
                  Name
                </label>
                <input
                  type="text"
                  value={newWalletName}
                  onChange={(e) => setNewWalletName(e.target.value)}
                  placeholder="AC-1"
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div>
                <label className="block text-gray-700 text-sm font-medium mb-1">
                  Private Key
                </label>
                <input
                  type="text"
                  value={newWalletKey}
                  onChange={(e) => setNewWalletKey(e.target.value)}
                  placeholder="Leave it blank for new account"
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
                />
              </div>
            </div>
            <div className="flex justify-end gap-3 mt-6">
              <button
                onClick={() => setShowModal(false)}
                className="px-6 py-2 border border-blue-600 text-blue-600 rounded-lg hover:bg-blue-50 transition-colors font-medium"
              >
                CANCEL
              </button>
              <button
                onClick={handleCreateWallet}
                className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors font-medium"
              >
                CREATE
              </button>
            </div>
          </div>
        </div>
      )}

      {showMultiModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl shadow-xl p-6 w-80 relative">
            <button
              onClick={() => setShowMultiModal(false)}
              className="absolute -top-3 -right-3 bg-blue-600 text-white rounded-full w-8 h-8 flex items-center justify-center hover:bg-blue-700 text-xl font-bold"
            >
              ×
            </button>
            <h2 className="text-xl font-semibold text-center mb-6">
              Create Multiple
            </h2>
            <div>
              <label className="block text-gray-700 text-sm font-medium mb-1">
                Count
              </label>
              <input
                type="number"
                value={multiCreateCount}
                onChange={(e) => setMultiCreateCount(e.target.value)}
                min="1"
                className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div className="flex justify-end gap-3 mt-6">
              <button
                onClick={() => setShowMultiModal(false)}
                className="px-6 py-2 border border-blue-600 text-blue-600 rounded-lg hover:bg-blue-50 transition-colors font-medium"
              >
                CANCEL
              </button>
              <button
                onClick={handleMultiCreateSubmit}
                className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors font-medium"
              >
                CREATE
              </button>
            </div>
          </div>
        </div>
      )}

      {showEditModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl shadow-xl p-6 w-96 relative">
            <button
              onClick={() => {
                setShowEditModal(false);
                setEditingWallet(null);
                setEditWalletName('');
              }}
              className="absolute -top-3 -right-3 bg-blue-600 text-white rounded-full w-8 h-8 flex items-center justify-center hover:bg-blue-700 text-xl font-bold"
            >
              ×
            </button>
            <h2 className="text-xl font-semibold text-center mb-6">
              Edit Account
            </h2>
            <div>
              <label className="block text-gray-700 text-sm font-medium mb-1">
                Name
              </label>
              <input
                type="text"
                value={editWalletName}
                onChange={(e) => setEditWalletName(e.target.value)}
                placeholder="AC-1"
                className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div className="flex justify-end gap-3 mt-6">
              <button
                onClick={() => {
                  setShowEditModal(false);
                  setEditingWallet(null);
                  setEditWalletName('');
                }}
                className="px-6 py-2 border border-blue-600 text-blue-600 rounded-lg hover:bg-blue-50 transition-colors font-medium"
              >
                CANCEL
              </button>
              <button
                onClick={handleEditSave}
                className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors font-medium"
              >
                SAVE
              </button>
            </div>
          </div>
        </div>
      )}

      {showDeleteModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl shadow-xl p-6 w-96 relative">
            <button
              onClick={handleCancelDelete}
              className="absolute -top-3 -right-3 bg-blue-600 text-white rounded-full w-8 h-8 flex items-center justify-center hover:bg-blue-700 text-xl font-bold"
            >
              ×
            </button>
            <div className="flex flex-col items-center">
              <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mb-4">
                <svg
                  className="w-8 h-8 text-red-500"
                  fill="currentColor"
                  viewBox="0 0 20 20"
                >
                  <path
                    fillRule="evenodd"
                    d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 
                    2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 
                    2H9zM7 8a1 1 0 012 0v6a1 1 0 
                    11-2 0V8zm5-1a1 1 0 00-1 1v6a1 
                    1 0 102 0V8a1 1 0 00-1-1z"
                    clipRule="evenodd"
                  />
                </svg>
              </div>
              <h2 className="text-xl font-semibold text-center mb-2">
                Confirm
              </h2>
              <p className="text-gray-500 text-center mb-6">
                Are you sure you want to remove this account?
              </p>
              <div className="flex gap-3 w-full">
                <button
                  onClick={handleCancelDelete}
                  className="flex-1 px-6 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors font-medium"
                >
                  NO
                </button>
                <button
                  onClick={handleConfirmDelete}
                  className="flex-1 px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors font-medium"
                >
                  YES
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {showDeletesModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl shadow-xl p-6 w-96 relative">
            <button
              onClick={handleCancelDelete}
              className="absolute -top-3 -right-3 bg-blue-600 text-white rounded-full w-8 h-8 flex items-center justify-center hover:bg-blue-700 text-xl font-bold"
            >
              ×
            </button>
            <div className="flex flex-col items-center">
              <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mb-4">
                <svg
                  className="w-8 h-8 text-red-500"
                  fill="currentColor"
                  viewBox="0 0 20 20"
                >
                  <path
                    fillRule="evenodd"
                    d="M9 2a1 1 0 00-.894.553L7.382 
                    4H4a1 1 0 000 2v10a2 2 0 002 
                    2h8a2 2 0 002-2V6a1 1 0 
                    100-2h-3.382l-.724-1.447A1 1 0 
                    0011 2H9zM7 8a1 1 0 012 
                    0v6a1 1 0 11-2 0V8zm5-1a1 1 0 
                    00-1 1v6a1 1 0 102 0V8a1 1 0 
                    00-1-1z"
                    clipRule="evenodd"
                  />
                </svg>
              </div>
              <h2 className="text-xl font-semibold text-center mb-2">
                Confirm
              </h2>
              <p className="text-gray-500 text-center mb-6">
                Are you sure you want to remove these accounts?
              </p>
              <div className="flex gap-3 w-full">
                <button
                  onClick={handleCancelDelete}
                  className="flex-1 px-6 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors font-medium"
                >
                  NO
                </button>
                <button
                  onClick={handleConfirmDelete}
                  className="flex-1 px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors font-medium"
                >
                  YES
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="fixed top-4 right-4 flex flex-col gap-2 z-50">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={`${
              toast.type === 'error' ? 'bg-red-500' : 'bg-blue-600'
            } text-white rounded-lg shadow-lg overflow-hidden min-w-96`}
          >
            <div className="px-4 py-3 flex items-start gap-3">
              {toast.type === 'error' && (
                <svg
                  className="w-5 h-5 mt-0.5 flex-shrink-0"
                  fill="currentColor"
                  viewBox="0 0 20 20"
                >
                  <path
                    fillRule="evenodd"
                    d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 
                    0l5.58 9.92c.75 1.334-.213 
                    2.98-1.742 2.98H4.42c-1.53 
                    0-2.493-1.646-1.743-2.98l5.58-9.92zM11 
                    13a1 1 0 11-2 0 1 1 0 012 
                    0zm-1-8a1 1 0 00-1 1v3a1 
                    1 0 002 0V6a1 1 0 00-1-1z"
                    clipRule="evenodd"
                  />
                </svg>
              )}
              {toast.type === 'success' && (
                <svg
                  className="w-5 h-5 mt-0.5 flex-shrink-0"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M13 16h-1v-4h-1m1-4h.01M21 
                    12a9 9 0 11-18 0 9 9 0 0118 0z"
                  />
                </svg>
              )}
              <span className="text-sm font-medium flex-1">
                {toast.message}
              </span>
              <button
                onClick={() => removeToast(toast.id)}
                className="text-white hover:text-gray-200 text-xl leading-none"
              >
                ×
              </button>
            </div>
            {toast.type === 'error' && (
              <div className="h-1 bg-red-400">
                <div
                  className="h-full bg-white"
                  style={{ animation: 'shrink 5s linear forwards' }}
                />
              </div>
            )}
            {toast.type === 'success' && (
              <div className="h-1 bg-blue-400">
                <div
                  className="h-full bg-white"
                  style={{ animation: 'shrink 3s linear forwards' }}
                />
              </div>
            )}
            <style>{`@keyframes shrink { from { width: 100%; } to { width: 0%; } }`}</style>
          </div>
        ))}
      </div>
    </div>
  );
};

export default SubWallet;