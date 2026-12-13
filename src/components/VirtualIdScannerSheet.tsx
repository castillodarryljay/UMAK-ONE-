import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  CameraRotate,
  CheckCircle,
  CircleNotch,
  IdentificationCard,
  LockKey,
  QrCode,
  ShieldCheck,
  Trash,
  UploadSimple,
  WarningCircle,
  X,
} from '@phosphor-icons/react';
import {
  captureSchoolIdFromVideo,
  processUploadedSchoolIdFile,
  scanLiveVideoFrameForQr,
} from '../lib/virtualIdBrowser';
import {
  buildScannableQrSvgData,
  extractStudentNumberFromQr,
  maskSensitiveQrPreview,
} from '../lib/virtualIdScanner';
import { useUmakStore } from '../lib/store';
import { BottomSheet } from './BottomSheet';

interface VirtualIdScannerSheetProps {
  open: boolean;
  onClose: () => void;
  onToast: (msg: string, tone?: 'default' | 'success' | 'info') => void;
  onStudentNumberDetected?: (studentNum: string) => void;
}

type CameraMode = 'id-capture' | 'qr-only' | null;

export const VirtualIdScannerSheet: React.FC<VirtualIdScannerSheetProps> = ({
  open,
  onClose,
  onToast,
  onStudentNumberDetected,
}) => {
  const {
    studentNumber,
    customIdFrontImage,
    customQrPayload,
    customQrSourceLabel,
    usePhotoIdAsFront,
    saveVirtualIdVault,
    clearVirtualIdVault,
  } = useUmakStore();

  const [draftImage, setDraftImage] = useState<string | null>(null);
  const [draftQr, setDraftQr] = useState<string | null>(null);
  const [draftQrSource, setDraftQrSource] = useState<string | null>(null);
  const [draftUsePhoto, setDraftUsePhoto] = useState(true);
  const [replaceAccountQr, setReplaceAccountQr] = useState(true);
  const [detectedIdFromQr, setDetectedIdFromQr] = useState<string | null>(null);
  const [applyDetectedNumber, setApplyDetectedNumber] = useState(false);

  const [isProcessing, setIsProcessing] = useState(false);
  const [scanNote, setScanNote] = useState<string | null>(null);
  const [scanError, setScanError] = useState<string | null>(null);

  // Live Camera state
  const [cameraMode, setCameraMode] = useState<CameraMode>(null);
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [liveQrDetected, setLiveQrDetected] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const scratchCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const frontFileInputRef = useRef<HTMLInputElement | null>(null);
  const nativeCameraInputRef = useRef<HTMLInputElement | null>(null);
  const backQrFileInputRef = useRef<HTMLInputElement | null>(null);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraMode(null);
    setLiveQrDetected(null);
  }, []);

  // Initialize drafts whenever sheet opens; stop camera cleanly when closing
  useEffect(() => {
    if (open) {
      setDraftImage(customIdFrontImage);
      setDraftQr(customQrPayload);
      setDraftQrSource(customQrSourceLabel);
      setDraftUsePhoto(usePhotoIdAsFront);
      setReplaceAccountQr(Boolean(customQrPayload));
      setDetectedIdFromQr(customQrPayload ? extractStudentNumberFromQr(customQrPayload) : null);
      setApplyDetectedNumber(false);
      setScanNote(null);
      setScanError(null);
      setCameraError(null);
    } else {
      stopCamera();
    }
  }, [
    open,
    customIdFrontImage,
    customQrPayload,
    customQrSourceLabel,
    usePhotoIdAsFront,
    stopCamera,
  ]);

  // Cleanup camera stream on unmount
  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
      }
    };
  }, []);

  const startCamera = useCallback(
    async (mode: Exclude<CameraMode, null>, facing: 'environment' | 'user' = facingMode) => {
      setCameraError(null);
      setScanError(null);
      setLiveQrDetected(null);

      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
      }

      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setCameraError(
          'Live camera preview is not supported in this browser. Tap "Upload ID Photo" or use your phone camera picker instead.'
        );
        nativeCameraInputRef.current?.click();
        return;
      }

      setCameraMode(mode);

      try {
        let stream: MediaStream;
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            video: {
              facingMode: { ideal: facing },
              width: { ideal: 1280 },
              height: { ideal: 720 },
            },
            audio: false,
          });
        } catch {
          // Fallback to any available camera (e.g., laptop webcam)
          stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
        }

        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
        }
      } catch {
        setCameraMode(null);
        setCameraError(
          'Camera permission was denied or no camera is available. You can still upload a photo of your School ID below.'
        );
      }
    },
    [facingMode]
  );

  // Live background QR polling while camera is open
  useEffect(() => {
    if (!cameraMode) return;
    if (!scratchCanvasRef.current) {
      scratchCanvasRef.current = document.createElement('canvas');
    }

    const interval = window.setInterval(() => {
      const video = videoRef.current;
      const canvas = scratchCanvasRef.current;
      if (!video || !canvas) return;
      const found = scanLiveVideoFrameForQr(video, canvas);
      if (found?.valid) {
        setLiveQrDetected(found.payload);
        if (cameraMode === 'qr-only') {
          setDraftQr(found.payload);
          setDraftQrSource('Scanned via Live Camera');
          setReplaceAccountQr(true);
          if (found.extractedStudentNumber) {
            setDetectedIdFromQr(found.extractedStudentNumber);
            if (found.extractedStudentNumber !== studentNumber) {
              setApplyDetectedNumber(true);
            }
          }
          setScanNote('School ID QR code captured! It will replace your account QR when saved.');
          stopCamera();
          onToast('School ID QR code scanned!', 'success');
        }
      }
    }, 350);

    return () => window.clearInterval(interval);
  }, [cameraMode, onToast, stopCamera, studentNumber]);

  const handleCapturePhoto = () => {
    const video = videoRef.current;
    if (!video) return;
    setIsProcessing(true);
    setScanError(null);

    try {
      const result = captureSchoolIdFromVideo(video);
      setDraftImage(result.imageDataUrl);
      setDraftUsePhoto(true);

      const detectedQr = result.qr?.valid
        ? result.qr.payload
        : liveQrDetected;

      if (detectedQr) {
        setDraftQr(detectedQr);
        setDraftQrSource('Auto-extracted from Captured ID');
        setReplaceAccountQr(true);
        const extractedId = result.qr?.extractedStudentNumber ?? extractStudentNumberFromQr(detectedQr);
        setDetectedIdFromQr(extractedId);
        if (extractedId && extractedId !== studentNumber) {
          setApplyDetectedNumber(true);
        }
        setScanNote('ID captured and QR code detected! Your account QR will be replaced with your School ID QR.');
        onToast('School ID captured & QR detected!', 'success');
      } else {
        setScanNote(
          'School ID photo captured! If your QR code is on the back of your ID, scan or upload the back side below.'
        );
        onToast('School ID photo captured!', 'success');
      }
      stopCamera();
    } catch {
      setScanError('Could not capture photo from camera. Please try again or upload an image.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleFrontUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setScanError('Please select a valid image file (JPG, PNG, or WebP).');
      return;
    }

    setIsProcessing(true);
    setScanError(null);
    setScanNote(null);

    try {
      const result = await processUploadedSchoolIdFile(file);
      setDraftImage(result.imageDataUrl);
      setDraftUsePhoto(true);

      if (result.qr?.valid) {
        setDraftQr(result.qr.payload);
        setDraftQrSource('Auto-extracted from School ID');
        setReplaceAccountQr(true);
        setDetectedIdFromQr(result.qr.extractedStudentNumber);
        if (
          result.qr.extractedStudentNumber &&
          result.qr.extractedStudentNumber !== studentNumber
        ) {
          setApplyDetectedNumber(true);
        }
        setScanNote(
          'School ID loaded and QR code detected! Your account QR will be replaced with your School ID QR.'
        );
        onToast('School ID & QR detected!', 'success');
      } else {
        setScanNote(
          'School ID photo loaded! No QR code was detected on this side — if your QR is on the back of your ID, upload or scan the back side below.'
        );
      }
    } catch {
      setScanError('Unable to read that image. Please try another photo of your School ID.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleBackQrUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setIsProcessing(true);
    setScanError(null);

    try {
      const result = await processUploadedSchoolIdFile(file);
      if (result.qr?.valid) {
        setDraftQr(result.qr.payload);
        setDraftQrSource('Extracted from Back of School ID');
        setReplaceAccountQr(true);
        setDetectedIdFromQr(result.qr.extractedStudentNumber);
        if (
          result.qr.extractedStudentNumber &&
          result.qr.extractedStudentNumber !== studentNumber
        ) {
          setApplyDetectedNumber(true);
        }
        setScanNote(
          'School ID QR code detected! It will replace your account QR when you tap Save.'
        );
        onToast('School ID QR code extracted!', 'success');
      } else {
        setScanError(
          'Could not detect a QR code in that photo. Make sure the QR code is well-lit, sharp, and centered, then try again.'
        );
      }
    } catch {
      setScanError('Unable to process that QR image. Please try a clearer photo.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleSave = () => {
    const finalQr = replaceAccountQr && draftQr ? draftQr : null;
    saveVirtualIdVault({
      customIdFrontImage: draftImage,
      customQrPayload: finalQr,
      customQrSourceLabel: finalQr ? draftQrSource || 'School ID QR' : null,
      usePhotoIdAsFront: Boolean(draftImage) && draftUsePhoto,
    });

    if (applyDetectedNumber && detectedIdFromQr && onStudentNumberDetected) {
      onStudentNumberDetected(detectedIdFromQr);
    }

    onToast(
      finalQr
        ? 'Virtual School ID & replaced QR saved privately on this device'
        : 'Virtual School ID saved privately on this device',
      'success'
    );
    onClose();
  };

  const handleClearVault = () => {
    clearVirtualIdVault();
    setDraftImage(null);
    setDraftQr(null);
    setDraftQrSource(null);
    setReplaceAccountQr(false);
    setDetectedIdFromQr(null);
    setApplyDetectedNumber(false);
    setScanNote(null);
    setScanError(null);
    onToast('Saved School ID removed & default account QR restored', 'info');
  };

  const qrSvgPreview = useMemo(
    () => (draftQr ? buildScannableQrSvgData(draftQr) : null),
    [draftQr]
  );

  const hasSavedVault = Boolean(customIdFrontImage || customQrPayload);
  const canSave = Boolean(draftImage || (replaceAccountQr && draftQr));

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title="Virtual School ID Studio"
      subtitle="Upload or capture your physical UMak ID & replace your QR"
      footer={
        <div className="flex items-center gap-2.5">
          {hasSavedVault && (
            <button
              type="button"
              onClick={handleClearVault}
              aria-label="Delete saved School ID and restore default QR"
              className="inline-flex min-h-[48px] items-center justify-center gap-1.5 rounded-2xl border border-rose-200 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-500/12 px-3.5 text-xs font-bold text-rose-700 dark:text-rose-300 hover:bg-rose-100 dark:hover:bg-rose-500/20 active:scale-[0.97] transition cursor-pointer shrink-0"
            >
              <Trash className="h-4 w-4" weight="duotone" aria-hidden="true" />
              <span>Reset ID</span>
            </button>
          )}
          <button
            type="button"
            disabled={!canSave || isProcessing}
            onClick={handleSave}
            className="flex-1 inline-flex min-h-[48px] items-center justify-center gap-2 rounded-2xl bg-[#1D4ED8] px-4 text-sm font-bold text-white shadow-md shadow-blue-600/25 hover:bg-[#1E40AF] active:scale-[0.97] transition cursor-pointer disabled:opacity-50"
          >
            <CheckCircle className="h-4.5 w-4.5" weight="fill" aria-hidden="true" />
            <span>Save Virtual ID</span>
          </button>
        </div>
      }
    >
      <div className="space-y-4">
        {/* Prominent On-Device Privacy & Safety Assurance */}
        <section
          aria-label="Privacy and data safety assurance"
          className="rounded-2xl bg-emerald-50/90 dark:bg-emerald-500/12 border border-emerald-200 dark:border-emerald-400/25 p-3.5 space-y-2"
        >
          <div className="flex items-start gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-xs">
              <ShieldCheck className="h-5 w-5" weight="fill" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-extrabold text-emerald-950 dark:text-emerald-200">
                Your ID &amp; Data Stay 100% Private on This Device
              </p>
              <p className="mt-0.5 text-[11.5px] text-emerald-900/90 dark:text-emerald-100/85 leading-relaxed">
                Your School ID photo and QR code are scanned locally inside your browser and{' '}
                <strong>never uploaded to any server or cloud database</strong>. Everything stays safely stored on this device and can be deleted anytime in one tap.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-1.5 pt-0.5 text-[10.5px] font-semibold text-emerald-800 dark:text-emerald-300">
            <span className="inline-flex items-center gap-1 rounded-lg bg-white/80 dark:bg-emerald-500/15 px-2 py-0.5">
              <LockKey className="h-3 w-3" weight="fill" aria-hidden="true" />
              Zero Cloud Upload
            </span>
            <span className="inline-flex items-center gap-1 rounded-lg bg-white/80 dark:bg-emerald-500/15 px-2 py-0.5">
              <QrCode className="h-3 w-3" weight="bold" aria-hidden="true" />
              Offline QR Scanner
            </span>
            <span className="inline-flex items-center gap-1 rounded-lg bg-white/80 dark:bg-emerald-500/15 px-2 py-0.5">
              <Trash className="h-3 w-3" weight="bold" aria-hidden="true" />
              1-Tap Delete
            </span>
          </div>
        </section>

        {/* Hidden File Inputs */}
        <input
          ref={frontFileInputRef}
          type="file"
          accept="image/*"
          aria-label="Upload School ID photo"
          onChange={(e) => void handleFrontUpload(e)}
          className="hidden"
        />
        <input
          ref={nativeCameraInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          aria-label="Capture School ID with device camera"
          onChange={(e) => void handleFrontUpload(e)}
          className="hidden"
        />
        <input
          ref={backQrFileInputRef}
          type="file"
          accept="image/*"
          aria-label="Upload School ID back side for QR code"
          onChange={(e) => void handleBackQrUpload(e)}
          className="hidden"
        />

        {/* Live Camera Viewfinder */}
        {cameraMode ? (
          <div className="rounded-2xl overflow-hidden bg-[#071433] border border-slate-700/80 shadow-lg space-y-3 p-3">
            <div className="relative aspect-[16/10] w-full overflow-hidden rounded-xl bg-black">
              <video
                ref={videoRef}
                playsInline
                muted
                autoPlay
                className="h-full w-full object-cover"
              />
              {/* Alignment Frame */}
              <div className="pointer-events-none absolute inset-4 rounded-2xl border-2 border-dashed border-[#FACC15]/80 shadow-[0_0_0_9999px_rgba(7,20,51,0.35)]" />

              {/* Live QR Status Badge */}
              <div className="absolute top-2.5 left-2.5 right-2.5 flex items-center justify-between gap-2">
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold backdrop-blur-md ${
                    liveQrDetected
                      ? 'bg-emerald-500/90 text-white'
                      : 'bg-black/60 text-white'
                  }`}
                >
                  <QrCode className="h-3.5 w-3.5" weight="bold" aria-hidden="true" />
                  {liveQrDetected
                    ? 'QR Code Detected!'
                    : cameraMode === 'qr-only'
                    ? 'Point camera at School ID QR...'
                    : 'Align your School ID inside the frame'}
                </span>
                <button
                  type="button"
                  onClick={stopCamera}
                  aria-label="Close camera viewfinder"
                  className="flex h-8 w-8 items-center justify-center rounded-full bg-black/65 text-white hover:bg-black/80 cursor-pointer"
                >
                  <X className="h-4 w-4" weight="bold" aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  const next = facingMode === 'environment' ? 'user' : 'environment';
                  setFacingMode(next);
                  void startCamera(cameraMode, next);
                }}
                aria-label="Switch front or back camera"
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-white/12 px-3 text-xs font-semibold text-white hover:bg-white/20 cursor-pointer"
              >
                <CameraRotate className="h-4 w-4" weight="duotone" aria-hidden="true" />
                <span>Flip</span>
              </button>
              {cameraMode === 'id-capture' ? (
                <button
                  type="button"
                  onClick={handleCapturePhoto}
                  className="flex-1 inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#FACC15] px-4 text-xs font-extrabold text-[#0B1F4B] hover:bg-[#FEF08A] active:scale-[0.97] transition cursor-pointer"
                >
                  <Camera className="h-4.5 w-4.5" weight="fill" aria-hidden="true" />
                  <span>Capture School ID</span>
                </button>
              ) : (
                <p className="flex-1 text-center text-xs font-medium text-blue-100">
                  Holding steady... QR auto-captures once recognized.
                </p>
              )}
            </div>
          </div>
        ) : (
          /* Primary Capture / Upload Buttons */
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              disabled={isProcessing}
              onClick={() => void startCamera('id-capture')}
              className="flex min-h-[54px] flex-col items-center justify-center gap-1 rounded-2xl bg-[#1D4ED8] px-3 py-2.5 text-white shadow-md shadow-blue-600/20 hover:bg-[#1E40AF] active:scale-[0.97] transition cursor-pointer disabled:opacity-50"
            >
              <Camera className="h-5 w-5" weight="duotone" aria-hidden="true" />
              <span className="text-xs font-bold">Capture School ID</span>
            </button>
            <button
              type="button"
              disabled={isProcessing}
              onClick={() => frontFileInputRef.current?.click()}
              className="flex min-h-[54px] flex-col items-center justify-center gap-1 rounded-2xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-white/6 px-3 py-2.5 text-slate-900 dark:text-white hover:bg-slate-100 dark:hover:bg-white/12 active:scale-[0.97] transition cursor-pointer disabled:opacity-50"
            >
              <UploadSimple className="h-5 w-5 text-[#1D4ED8] dark:text-[#FACC15]" weight="duotone" aria-hidden="true" />
              <span className="text-xs font-bold">Upload ID Photo</span>
            </button>
          </div>
        )}

        {/* Loading indicator */}
        {isProcessing && (
          <div className="flex items-center justify-center gap-2 rounded-2xl bg-blue-50 dark:bg-blue-500/12 p-3 text-xs font-semibold text-[#1D4ED8] dark:text-blue-200">
            <CircleNotch className="h-4 w-4 animate-spin" weight="bold" aria-hidden="true" />
            <span>Scanning ID &amp; checking for QR code on-device...</span>
          </div>
        )}

        {/* Camera / Scan Error */}
        {(cameraError || scanError) && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-2xl bg-rose-50 dark:bg-rose-500/12 border border-rose-200 dark:border-rose-400/25 p-3 text-xs text-rose-800 dark:text-rose-200 leading-relaxed"
          >
            <WarningCircle className="h-4.5 w-4.5 shrink-0 mt-0.5 text-rose-600 dark:text-rose-400" weight="duotone" aria-hidden="true" />
            <span>{scanError || cameraError}</span>
          </div>
        )}

        {/* Friendly Scan Note */}
        {scanNote && !scanError && (
          <div
            role="status"
            className="flex items-start gap-2 rounded-2xl bg-blue-50 dark:bg-blue-500/12 border border-blue-200/80 dark:border-blue-400/25 p-3 text-xs text-slate-800 dark:text-blue-100 leading-relaxed"
          >
            <CheckCircle className="h-4.5 w-4.5 shrink-0 mt-0.5 text-[#1D4ED8] dark:text-[#FACC15]" weight="fill" aria-hidden="true" />
            <span>{scanNote}</span>
          </div>
        )}

        {/* Uploaded / Captured School ID Preview */}
        {draftImage && (
          <div className="rounded-2xl bg-slate-50 dark:bg-white/5 border border-slate-200/80 dark:border-white/10 p-3.5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <IdentificationCard className="h-4.5 w-4.5 text-[#1D4ED8] dark:text-[#FACC15]" weight="duotone" aria-hidden="true" />
                <p className="text-xs font-bold text-slate-900 dark:text-white">
                  Virtual School ID Preview
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDraftImage(null)}
                className="text-[11px] font-semibold text-rose-600 dark:text-rose-400 hover:underline cursor-pointer"
              >
                Remove Photo
              </button>
            </div>

            <div className="relative overflow-hidden rounded-2xl border border-slate-200 dark:border-white/15 bg-[#0B1F4B] aspect-[1.586/1] flex items-center justify-center">
              <img
                src={draftImage}
                alt="Uploaded UMak School ID preview"
                className="h-full w-full object-contain"
              />
            </div>

            <label className="flex items-center justify-between gap-3 pt-1 cursor-pointer">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-200">
                Display this School ID photo on the front of my Virtual ID card
              </span>
              <input
                type="checkbox"
                checked={draftUsePhoto}
                onChange={(e) => setDraftUsePhoto(e.target.checked)}
                className="h-4.5 w-4.5 rounded accent-[#1D4ED8] cursor-pointer"
              />
            </label>
          </div>
        )}

        {/* Extracted School ID QR Replacement Section */}
        <div className="rounded-2xl bg-slate-50 dark:bg-white/5 border border-slate-200/80 dark:border-white/10 p-3.5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <QrCode className="h-4.5 w-4.5 text-[#1D4ED8] dark:text-[#FACC15]" weight="duotone" aria-hidden="true" />
              <p className="text-xs font-bold text-slate-900 dark:text-white">
                School ID QR Code
              </p>
            </div>
            {draftQr && (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 dark:bg-emerald-500/20 px-2 py-0.5 text-[10.5px] font-bold text-emerald-800 dark:text-emerald-300">
                Detected
              </span>
            )}
          </div>

          {draftQr && qrSvgPreview ? (
            <div className="space-y-3">
              <div className="flex items-center gap-3.5">
                <div className="rounded-xl bg-white p-2 border border-slate-200 shadow-xs shrink-0">
                  <svg
                    viewBox={`0 0 ${qrSvgPreview.size} ${qrSvgPreview.size}`}
                    className="h-18 w-18"
                    role="img"
                    aria-label="Extracted School ID QR code preview"
                  >
                    <rect width={qrSvgPreview.size} height={qrSvgPreview.size} fill="#FFFFFF" />
                    <path d={qrSvgPreview.path} fill="#0B1F4B" />
                  </svg>
                </div>
                <div className="min-w-0 flex-1 space-y-1">
                  <p className="text-xs font-bold text-slate-900 dark:text-white">
                    {draftQrSource || 'Extracted from School ID'}
                  </p>
                  <p className="text-[11px] font-mono text-slate-600 dark:text-slate-300 truncate">
                    {maskSensitiveQrPreview(draftQr)}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                    Real ISO-scannable QR ready to replace your default account QR.
                  </p>
                </div>
              </div>

              <label className="flex items-center justify-between gap-3 pt-1 border-t border-slate-200/70 dark:border-white/10 cursor-pointer">
                <span className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                  Replace my account QR with this School ID QR
                </span>
                <input
                  type="checkbox"
                  checked={replaceAccountQr}
                  onChange={(e) => setReplaceAccountQr(e.target.checked)}
                  className="h-4.5 w-4.5 rounded accent-[#1D4ED8] cursor-pointer"
                />
              </label>

              {detectedIdFromQr && detectedIdFromQr !== studentNumber && (
                <label className="flex items-center justify-between gap-3 cursor-pointer">
                  <span className="text-xs text-slate-600 dark:text-slate-300">
                    Update Student Number to{' '}
                    <strong className="font-mono text-slate-900 dark:text-white">
                      {detectedIdFromQr}
                    </strong>
                  </span>
                  <input
                    type="checkbox"
                    checked={applyDetectedNumber}
                    onChange={(e) => setApplyDetectedNumber(e.target.checked)}
                    className="h-4.5 w-4.5 rounded accent-[#1D4ED8] cursor-pointer"
                  />
                </label>
              )}

              <div className="flex items-center justify-between gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => backQrFileInputRef.current?.click()}
                  className="text-xs font-semibold text-[#1D4ED8] dark:text-[#FACC15] hover:underline cursor-pointer"
                >
                  Scan a different QR photo
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDraftQr(null);
                    setReplaceAccountQr(false);
                    setDetectedIdFromQr(null);
                  }}
                  className="text-xs font-semibold text-slate-500 dark:text-slate-400 hover:text-rose-600 cursor-pointer"
                >
                  Use default QR
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-2.5">
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                When you upload or capture your ID, UMak One automatically detects any QR code on it. If your QR code is on the <strong>back of your School ID</strong>, scan or upload it here:
              </p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={isProcessing}
                  onClick={() => void startCamera('qr-only')}
                  className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl bg-white dark:bg-white/10 border border-slate-200 dark:border-white/15 px-3 text-xs font-semibold text-slate-800 dark:text-white hover:bg-slate-100 dark:hover:bg-white/15 transition cursor-pointer"
                >
                  <Camera className="h-4 w-4 text-[#1D4ED8] dark:text-[#FACC15]" weight="duotone" aria-hidden="true" />
                  <span>Scan Back QR</span>
                </button>
                <button
                  type="button"
                  disabled={isProcessing}
                  onClick={() => backQrFileInputRef.current?.click()}
                  className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl bg-white dark:bg-white/10 border border-slate-200 dark:border-white/15 px-3 text-xs font-semibold text-slate-800 dark:text-white hover:bg-slate-100 dark:hover:bg-white/15 transition cursor-pointer"
                >
                  <UploadSimple className="h-4 w-4 text-[#1D4ED8] dark:text-[#FACC15]" weight="duotone" aria-hidden="true" />
                  <span>Upload Back QR</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </BottomSheet>
  );
};
