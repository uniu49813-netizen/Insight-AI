import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Bluetooth, BluetoothConnected, BluetoothOff, X, RefreshCw, AlertCircle, CheckCircle2 } from 'lucide-react';
import { cn } from '../lib/utils';

export interface BluetoothDeviceInfo {
  id: string;
  name: string;
  connected: boolean;
  batteryLevel?: number | null;
}

interface BluetoothModalProps {
  isOpen: boolean;
  onClose: () => void;
  onDeviceChange?: (device: BluetoothDeviceInfo | null) => void;
}

export const BluetoothModal: React.FC<BluetoothModalProps> = ({
  isOpen,
  onClose,
  onDeviceChange
}) => {
  const [isSupported, setIsSupported] = useState(true);
  const [isScanning, setIsScanning] = useState(false);
  const [device, setDevice] = useState<BluetoothDeviceInfo | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [rawDeviceRef, setRawDeviceRef] = useState<any>(null);

  useEffect(() => {
    if (typeof navigator !== 'undefined') {
      setIsSupported('bluetooth' in navigator);
    }
  }, []);

  const handleConnect = async () => {
    setErrorMsg(null);
    setIsScanning(true);

    try {
      if (!('bluetooth' in navigator)) {
        throw new Error("Web Bluetooth is not supported in this browser. Please use Chrome, Edge, or a Chromium-based browser.");
      }

      const bt = (navigator as any).bluetooth;
      const selectedDevice = await bt.requestDevice({
        acceptAllDevices: true,
        optionalServices: ['battery_service', 'device_information', 'generic_access']
      });

      if (!selectedDevice) {
        setIsScanning(false);
        return;
      }

      setRawDeviceRef(selectedDevice);

      // Attempt GATT server connection
      let gattConnected = false;
      let batteryVal: number | null = null;

      try {
        if (selectedDevice.gatt) {
          const server = await selectedDevice.gatt.connect();
          gattConnected = server.connected;

          // Attempt reading battery level if service exists
          try {
            const batteryService = await server.getPrimaryService('battery_service');
            const batteryChar = await batteryService.getCharacteristic('battery_level');
            const val = await batteryChar.readValue();
            batteryVal = val.getUint8(0);
          } catch (e) {
            // Battery service optional
          }
        }
      } catch (gattErr) {
        console.warn("GATT connect warning:", gattErr);
      }

      const devInfo: BluetoothDeviceInfo = {
        id: selectedDevice.id || `bt-${Date.now()}`,
        name: selectedDevice.name || 'Wireless Device',
        connected: selectedDevice.gatt?.connected ?? true,
        batteryLevel: batteryVal
      };

      setDevice(devInfo);
      if (onDeviceChange) onDeviceChange(devInfo);

      // Listen for disconnection
      selectedDevice.addEventListener('gattserverdisconnected', () => {
        setDevice(prev => prev ? { ...prev, connected: false } : null);
        if (onDeviceChange) onDeviceChange(null);
      });

    } catch (err: any) {
      console.warn("Bluetooth connection error:", err);
      if (err.name !== 'NotFoundError') {
        setErrorMsg(err.message || "Failed to connect to Bluetooth device.");
      }
    } finally {
      setIsScanning(false);
    }
  };

  const handleDisconnect = () => {
    try {
      if (rawDeviceRef && rawDeviceRef.gatt && rawDeviceRef.gatt.connected) {
        rawDeviceRef.gatt.disconnect();
      }
    } catch (e) {}

    setDevice(null);
    setRawDeviceRef(null);
    if (onDeviceChange) onDeviceChange(null);
  };

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md">
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 8 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 8 }}
          transition={{ duration: 0.2 }}
          className="relative w-full max-w-md bg-zinc-950 border border-zinc-800 rounded-2xl shadow-2xl overflow-hidden text-zinc-100 flex flex-col"
        >
          {/* Header */}
          <div className="flex items-center justify-between px-5 py-4 border-b border-zinc-800/80 bg-zinc-900/60">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg bg-zinc-800 flex items-center justify-center text-zinc-200">
                <Bluetooth className="w-4 h-4" />
              </div>
              <div>
                <h3 className="font-semibold text-sm text-zinc-100">Bluetooth Devices</h3>
                <p className="text-[11px] text-zinc-400">Connect & pair wireless peripherals</p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="p-1.5 text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800/80 rounded-lg transition-colors cursor-pointer"
              title="Close"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Content Area */}
          <div className="p-5 flex flex-col gap-4">
            {!isSupported ? (
              <div className="flex flex-col items-center justify-center p-6 text-center rounded-xl bg-zinc-900/60 border border-zinc-800">
                <AlertCircle className="w-8 h-8 text-zinc-400 mb-2" />
                <h4 className="text-xs font-semibold text-zinc-200 mb-1">Web Bluetooth Unavailable</h4>
                <p className="text-[11px] text-zinc-400 leading-relaxed max-w-xs">
                  Your browser or current device does not support the Web Bluetooth API. Please use Google Chrome, Microsoft Edge, or a Chromium browser over HTTPS.
                </p>
              </div>
            ) : device ? (
              <div className="flex flex-col gap-3">
                <div className="p-4 rounded-xl bg-zinc-900/80 border border-zinc-800 flex items-center justify-between">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-zinc-800 flex items-center justify-center text-zinc-200 shrink-0">
                      <BluetoothConnected className="w-5 h-5 text-zinc-200" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-zinc-100 truncate">{device.name}</div>
                      <div className="text-[11px] text-zinc-400 font-mono truncate">
                        {device.connected ? "Active & Connected" : "Disconnected"}
                        {device.batteryLevel !== null && device.batteryLevel !== undefined && ` • ${device.batteryLevel}% Battery`}
                      </div>
                    </div>
                  </div>

                  <span className="w-2 h-2 rounded-full bg-zinc-200 animate-pulse shrink-0" />
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={handleDisconnect}
                    className="flex-1 py-2 px-3 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-xs font-medium text-zinc-300 transition-colors cursor-pointer text-center"
                  >
                    Disconnect
                  </button>
                  <button
                    onClick={handleConnect}
                    disabled={isScanning}
                    className="flex-1 py-2 px-3 rounded-xl bg-zinc-100 hover:bg-white text-zinc-950 text-xs font-semibold transition-colors cursor-pointer text-center disabled:opacity-50"
                  >
                    Pair Another
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center py-6 px-4 text-center rounded-xl bg-zinc-900/40 border border-zinc-800/80">
                <div className="w-12 h-12 rounded-2xl bg-zinc-800/80 flex items-center justify-center text-zinc-300 mb-3 border border-zinc-700/60">
                  <Bluetooth className="w-6 h-6" />
                </div>
                <h4 className="text-xs font-semibold text-zinc-200 mb-1">No Bluetooth Device Paired</h4>
                <p className="text-[11px] text-zinc-400 max-w-xs mb-4">
                  Pair headphones, gamepads, heart-rate monitors, keyboards, or smart sensors directly in your browser.
                </p>
                <button
                  onClick={handleConnect}
                  disabled={isScanning}
                  className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-zinc-100 hover:bg-white text-zinc-950 text-xs font-semibold transition-all cursor-pointer shadow-md disabled:opacity-50 active:scale-95"
                >
                  {isScanning ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      <span>Scanning...</span>
                    </>
                  ) : (
                    <>
                      <Bluetooth className="w-3.5 h-3.5" />
                      <span>Scan for Devices</span>
                    </>
                  )}
                </button>
              </div>
            )}

            {errorMsg && (
              <div className="p-3 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-zinc-300 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 text-zinc-400" />
                <span>{errorMsg}</span>
              </div>
            )}
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
