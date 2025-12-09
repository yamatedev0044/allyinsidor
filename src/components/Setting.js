// src/components/Setting.js
import React, { useState, useEffect } from 'react';

// Setting Component
const Setting = () => {
  const [ethAmount, setEthAmount] = useState('0.1');
  const [pkOrUnclogCount, setPkOrUnclogCount] = useState('');
  const [accountsPercent, setAccountsPercent] = useState('100');
  const [autoBuyInterval, setAutoBuyInterval] = useState('20');
  const [autoSellInterval, setAutoSellInterval] = useState('40');
  const [normalGasMultiplierBuy, setNormalGasMultiplierBuy] = useState('1.1');
  const [gasLimit, setGasLimit] = useState('0.15');
  const [normalGasMultiplierSell, setNormalGasMultiplierSell] = useState('1.1');
  const [rmLimits, setRmLimits] = useState(false);
  const [renounceRm, setRenounceRm] = useState(true);
  const [renounceRen, setRenounceRen] = useState(true);
  const [initialPoolEthAmount, setInitialPoolEthAmount] = useState('1');
  const [initialPoolTokenPercent, setInitialPoolTokenPercent] = useState('94');
  const [selectCount, setSelectCount] = useState('1');
  const [siphonEnabled, setSiphonEnabled] = useState(false);
  const [gasX, setGasX] = useState('1.1');
  const [lpBurnValue, setLpBurnValue] = useState('0');
  const [selectMode, setSelectMode] = useState('Single');

  // Broadcast settings to the rest of the app via sessionStorage + custom event
  useEffect(() => {
    const settings = {
      ethAmount,
      pkOrUnclogCount,
      accountsPercent,
      autoBuyInterval,
      autoSellInterval,
      normalGasMultiplierBuy,
      gasLimit,
      normalGasMultiplierSell,
      rmLimits,
      renounceRm,
      renounceRen,
      initialPoolEthAmount,
      initialPoolTokenPercent,
      selectCount,
      siphonEnabled,
      gasX,
      lpBurnValue,
      selectMode,
    };
    const settingsStr = JSON.stringify(settings);
    if (settingsStr !== sessionStorage.getItem('settings')) {
      sessionStorage.setItem('settings', settingsStr);
      window.dispatchEvent(
        new CustomEvent('settingsChanged', { detail: settings }),
      );
    }
  }, [
    ethAmount,
    pkOrUnclogCount,
    accountsPercent,
    autoBuyInterval,
    autoSellInterval,
    normalGasMultiplierBuy,
    gasLimit,
    normalGasMultiplierSell,
    rmLimits,
    renounceRm,
    renounceRen,
    initialPoolEthAmount,
    initialPoolTokenPercent,
    selectCount,
    siphonEnabled,
    gasX,
    lpBurnValue,
    selectMode,
  ]);

  const handleSiphon = () => {
    console.log('Siphon clicked');
  };

  const handleLpBurn = () => {
    console.log('LP Burn clicked');
  };

  const handleSelectCountChange = (e) => {
    const value = e.target.value;
    if (value === '') {
      setSelectCount('');
      return;
    }
    const numValue = parseInt(value, 10);
    if (!isNaN(numValue)) {
      const clampedValue = Math.min(Math.max(numValue, 1), 5);
      setSelectCount(clampedValue.toString());
    }
  };

  const handleSelectCountBlur = () => {
    if (selectCount === '' || parseInt(selectCount, 10) < 1) {
      setSelectCount('1');
    }
  };

  return (
    <div className="card cardlabel sticky-top align-top mb-4 bg-white rounded-lg shadow-sm p-6">
      <h2 className="text-lg font-semibold">Setting</h2>

      <div className="grid grid-rows-3 grid-cols-4 gap-2">
        <div>
          <label className="text-xs text-gray-400 block mb-1">ETH Amount</label>
          <input
            type="text"
            value={ethAmount}
            onChange={(e) => setEthAmount(e.target.value)}
            className="border border-gray-300 rounded px-3 py-2 w-full text-sm focus:outline-none"
          />
        </div>

        <div>
          <label className="text-xs text-gray-400 block mb-1">
            PK or Unclog count
          </label>
          <input
            type="text"
            value={pkOrUnclogCount}
            onChange={(e) => setPkOrUnclogCount(e.target.value)}
            className="border border-gray-300 rounded px-3 py-2 w-full text-sm focus:outline-none"
          />
        </div>

        <div>
          <label className="text-xs text-gray-400 flex items-center gap-1 mb-1">
            Account&apos;s Percent(%)
          </label>
          <input
            type="text"
            value={accountsPercent}
            onChange={(e) => setAccountsPercent(e.target.value)}
            className="border border-gray-300 rounded px-3 py-2 w-full text-sm focus:outline-none"
          />
        </div>

        <div>
          <div className="flex gap-2">
            <div>
              <label className="text-xs text-gray-400 block mb-1">Buy</label>
              <input
                type="text"
                value={autoBuyInterval}
                onChange={(e) => setAutoBuyInterval(e.target.value)}
                className="border border-gray-300 rounded px-3 py-2 w-full text-sm focus:outline-none"
              />
            </div>
            <div>
              <label className="text-xs text-gray-400 block mb-1">Sell</label>
              <input
                type="text"
                value={autoSellInterval}
                onChange={(e) => setAutoSellInterval(e.target.value)}
                className="border border-gray-300 rounded px-3 py-2 w-full text-sm focus:outline-none"
              />
            </div>
          </div>
        </div>

        <div>
          <label className="text-xs text-gray-400 block mb-1">
            Normal Gas Multiplier
          </label>
          <input
            type="text"
            value={normalGasMultiplierBuy}
            onChange={(e) => setNormalGasMultiplierBuy(e.target.value)}
            className="border border-gray-300 rounded px-3 py-2 w-full text-sm focus:outline-none"
          />
        </div>

        <div>
          <label className="text-xs text-gray-400 block mb-1">Gas Limit</label>
          <input
            type="text"
            value={gasLimit}
            onChange={(e) => setGasLimit(e.target.value)}
            className="border border-gray-300 rounded px-3 py-2 w-full text-sm focus:outline-none"
          />
        </div>

        <div>
          <label className="text-xs text-gray-400 block mb-1">
            Normal Gas Multiplier
          </label>
          <input
            type="text"
            value={normalGasMultiplierSell}
            onChange={(e) => setNormalGasMultiplierSell(e.target.value)}
            className="border border-gray-300 rounded px-3 py-2 w-full text-sm focus:outline-none"
          />
        </div>

        <div>
          <label className="text-xs text-gray-400 block mb-1">Rm Limits</label>
          <div className="flex items-center gap-2 mt-3">
            <input
              type="checkbox"
              checked={rmLimits}
              onChange={(e) => setRmLimits(e.target.checked)}
              className="w-4 h-4 rounded border-gray-300 focus:outline-none"
            />
            <button
              onClick={() => setRenounceRm(!renounceRm)}
              className={`px-3 py-1.5 rounded text-xs font-medium ${
                renounceRm ? 'bg-blue-600 text-white' : 'bg-gray-200 text-gray-600'
              }`}
            >
              RM
            </button>
            <input
              type="checkbox"
              checked={rmLimits}
              onChange={(e) => setRmLimits(e.target.checked)}
              className="w-4 h-4 rounded border-gray-300"
            />
            <button
              onClick={() => setRenounceRen(!renounceRen)}
              className={`px-3 py-1.5 rounded text-xs font-medium ${
                renounceRen ? 'bg-blue-600 text-white' : 'bg-gray-200 text-gray-600'
              }`}
            >
              REN
            </button>
          </div>
        </div>

        <div>
          <label className="text-xs text-gray-400 block mb-1">
            Initial Pool ETH Amount
          </label>
          <input
            type="text"
            value={initialPoolEthAmount}
            onChange={(e) => setInitialPoolEthAmount(e.target.value)}
            className="border border-gray-300 rounded px-3 py-2 w-full text-sm focus:outline-none"
          />
        </div>

        <div>
          <label className="text-xs text-gray-400 block mb-1">
            Initial Pool Token Percent
          </label>
          <input
            type="text"
            value={initialPoolTokenPercent}
            onChange={(e) => setInitialPoolTokenPercent(e.target.value)}
            className="border border-gray-300 rounded px-3 py-2 w-full text-sm focus:outline-none"
          />
        </div>

        <div>
          <label className="text-xs text-gray-400 block mb-1">
            Select count (max: 5)
          </label>
          <input
            type="number"
            value={selectCount}
            onChange={handleSelectCountChange}
            onBlur={handleSelectCountBlur}
            min="1"
            max="5"
            className="border border-gray-300 rounded px-3 py-2 w-full text-sm focus:outline-none"
          />
        </div>

        <div>
          <label className="text-xs text-gray-400 block mb-1">Method</label>
          <select
            value={selectMode}
            onChange={(e) => setSelectMode(e.target.value)}
            className="border border-gray-300 rounded px-3 py-2 w-full text-sm focus:outline-none"
            aria-label="Select mode"
          >
            <option value="Single">Single</option>
            <option value="Add">Add</option>
          </select>
        </div>
      </div>

      <div className="flex items-center gap-2 border-t border-gray-100 pt-3 mt-2">
        <input
          type="checkbox"
          checked={siphonEnabled}
          onChange={(e) => setSiphonEnabled(e.target.checked)}
          className="w-4 h-4 rounded border-gray-300"
        />
        <input
          type="text"
          placeholder=""
          className="border border-gray-300 rounded px-3 py-2 w-28 text-sm focus:outline-none"
        />
        <button
          onClick={handleSiphon}
          className="bg-blue-600 text-white px-5 py-2 rounded-md text-sm font-medium hover:bg-blue-700 transition-colors"
        >
          SIPHON
        </button>
        <div className="flex items-center gap-2 ml-auto">
          <span className="text-xs text-gray-400">Gas X</span>
          <input
            type="text"
            value={gasX}
            onChange={(e) => setGasX(e.target.value)}
            className="border border-gray-300 rounded px-3 py-2 w-16 text-sm focus:outline-none"
          />
        </div>
        <button
          onClick={handleLpBurn}
          className="bg-blue-600 text-white px-5 py-2 rounded-md text-sm font-medium hover:bg-blue-700 transition-colors leading-tight"
        >
          LP<br />BURN
        </button>
        <input
          type="text"
          value={lpBurnValue}
          onChange={(e) => setLpBurnValue(e.target.value)}
          className="border border-gray-300 rounded px-3 py-2 w-16 text-sm focus:outline-none"
        />
      </div>
    </div>
  );
};

export default Setting;