import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import {
  ArrowClockwise,
  Camera,
  CameraRotate,
  CheckCircle,
  CircleNotch,
  Crop,
  IdentificationCard,
  LockKey,
  MagicWand,
  QrCode,
  ShieldCheck,
  SlidersHorizontal,
  Trash,
  UploadSimple,
  WarningCircle,
  X,
} from '@phosphor-icons/react';
import {
  captureSchoolIdFromVideo,
  extractQrFromUploadedFile,
  processUploadedSchoolIdFile,
  recropSchoolIdFromRaw,
  scanLiveVideoFrameForQr,
} from '../lib/virtualIdBrowser';
import {
  buildScannableQrSvgData,
  extractStudentNumberFromQr,
  maskSensitiveQrPreview,
  type CropAdjustments,
  type DetectedCardBounds,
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
  } = useUmakStore(
    useShallow((s) => ({
      studentNumber: s.studentNumber,
      customIdFrontImage: s.customIdFrontImage,
      customQrPayload: s.customQrPayload,
      customQrSourceLabel: s.customQrSourceLabel,
      usePhotoIdAsFront: s.usePhotoIdAsFront,
      saveVirtualIdVault: s.saveVirtualIdVault,
      clearVirtualIdVault: s.clearVirtualIdVault,
    }))
  );

  // Draft images & auto-crop / digital studio state
  const [draftDigitalImage, setDraftDigitalImage] = useState<string | null>(null);
  const [draftOriginalImage, setDraftOriginalImage] = useState<string | null>(null);
  const [rawSourceImage, setRawSourceImage] = useState<string | null>(null);
  const [detectedBounds, setDetectedBounds] = useState<DetectedCardBounds | null>(null);
  const [autoCroppedFlag, setAutoCroppedFlag] = useState(false);
  const [useDigitalFilter, setUseDigitalFilter] = useState(true);
  const [showCropTools, setShowCropTools] = useState(false);
  const [cropAdjust, setCropAdjust] = useState<CropAdjustments>({
    zoom: 1,
    offsetX: 0,
    offsetY: 0,
    rotationDeg: 0,
  });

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

  const activeDraftImage = useDigitalFilter
    ? draftDigitalImage ?? draftOriginalImage
    : draftOriginalImage ?? draftDigitalImage;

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
      setDraftDigitalImage(customIdFrontImage);
      setDraftOriginalImage(customIdFrontImage);
      setRawSourceImage(null);
      setDetectedBounds(null);
      setAutoCroppedFlag(false);
      setUseDigitalFilter(true);
      setShowCropTools(false);
      setCropAdjust({ zoom: 1, offsetX: 0, offsetY: 0, rotationDeg: 0 });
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

  // Re-render portrait crop smoothly whenever user rotates or nudges manual crop sliders
  const applyManualRecrop = useCallback(
    async (nextAdjust: CropAdjustments) => {
      setCropAdjust(nextAdjust);
      if (!rawSourceImage || !detectedBounds) return;
      try {
        const updated = await recropSchoolIdFromRaw(rawSourceImage, detectedBounds, nextAdjust);
        setDraftDigitalImage(updated.digitalDataUrl);
        setDraftOriginalImage(updated.originalCroppedDataUrl);
      } catch {
        // ignore transient canvas errors
      }
    },
    [rawSourceImage, detectedBounds]
  );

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
          // Request portrait-oriented video stream for vertical UMak School IDs
          stream = await navigator.mediaDevices.getUserMedia({
            video: {
              facingMode: { ideal: facing },
              width: { ideal: 720 },
              height: { ideal: 1280 },
              aspectRatio: { ideal: 54 / 85.6 },
            },
            audio: false,
          });
        } catch {
          // Graceful fallback for laptops / browsers that ignore portrait aspectRatio
          stream = await navigator.mediaDevices.getUserMedia({
            video: { facingMode: { ideal: facing } },
            audio: false,
          });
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

  // Lightweight live QR polling (650ms in qr-only, 950ms in id-capture) so camera stays smooth 60fps
  useEffect(() => {
    if (!cameraMode) return;
    if (!scratchCanvasRef.current) {
      scratchCanvasRef.current = document.createElement('canvas');
    }

    const pollMs = cameraMode === 'qr-only' ? 600 : 950;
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
    }, pollMs);

    return () => window.clearInterval(interval);
  }, [cameraMode, onToast, stopCamera, studentNumber]);

  const applyProcessedResult = (
    result: ReturnType<typeof captureSchoolIdFromVideo>,
    sourceKind: 'capture' | 'upload'
  ) => {
    setDraftDigitalImage(result.digitalDataUrl);
    setDraftOriginalImage(result.originalCroppedDataUrl);
    setRawSourceImage(result.rawSourceDataUrl);
    setDetectedBounds(result.bounds);
    setAutoCroppedFlag(result.autoCropped);
    setUseDigitalFilter(true);
    setShowCropTools(false);
    setCropAdjust({
      zoom: 1,
      offsetX: 0,
      offsetY: 0,
      rotationDeg: result.appliedRotation,
    });
    setDraftUsePhoto(true);

    const detectedQr = result.qr?.valid ? result.qr.payload : sourceKind === 'capture' ? liveQrDetected : null;
    const cropLabel = result.autoCropped
      ? 'Auto-cropped to portrait & digitized'
      : 'Framed in portrait & digitized';

    if (detectedQr) {
      setDraftQr(detectedQr);
      setDraftQrSource(
        sourceKind === 'capture' ? 'Auto-extracted from Captured ID' : 'Auto-extracted from Uploaded ID'
      );
      setReplaceAccountQr(true);
      const extractedId =
        result.qr?.extractedStudentNumber ?? extractStudentNumberFromQr(detectedQr);
      setDetectedIdFromQr(extractedId);
      if (extractedId && extractedId !== studentNumber) {
        setApplyDetectedNumber(true);
      }
      setScanNote(
        `${cropLabel}, and your School ID QR code was detected! It will replace your account QR when saved.`
      );
      onToast('School ID auto-cropped & QR detected!', 'success');
    } else {
      setScanNote(
        `${cropLabel}! If your QR code is on the back of your ID, scan or upload the back side below.`
      );
      onToast(
        sourceKind === 'capture' ? 'School ID captured & digitized!' : 'School ID auto-cropped & digitized!',
        'success'
      );
    }
  };

  const handleCapturePhoto = () => {
    const video = videoRef.current;
    if (!video) return;
    setIsProcessing(true);
    setScanError(null);

    // Yield 1 frame so the processing spinner paints smoothly before canvas work
    window.requestAnimationFrame(() => {
      try {
        const result = captureSchoolIdFromVideo(video);
        applyProcessedResult(result, 'capture');
        stopCamera();
      } catch {
        setScanError('Could not capture photo from camera. Please try again or upload an image.');
      } finally {
        setIsProcessing(false);
      }
    });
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
      applyProcessedResult(result, 'upload');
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
      const qr = await extractQrFromUploadedFile(file);
      if (qr?.valid) {
        setDraftQr(qr.payload);
        setDraftQrSource('Extracted from Back of School ID');
        setReplaceAccountQr(true);
        setDetectedIdFromQr(qr.extractedStudentNumber);
        if (qr.extractedStudentNumber && qr.extractedStudentNumber !== studentNumber) {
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

  const handleRotate90 = () => {
    const nextRot = ((cropAdjust.rotationDeg + 90) % 360) as 0 | 90 | 180 | 270;
    void applyManualRecrop({ ...cropAdjust, rotationDeg: nextRot });
  };

  const handleSave = () => {
    const finalQr = replaceAccountQr && draftQr ? draftQr : null;
    saveVirtualIdVault({
      customIdFrontImage: activeDraftImage,
      customQrPayload: finalQr,
      customQrSourceLabel: finalQr ? draftQrSource || 'School ID QR' : null,
      usePhotoIdAsFront: Boolean(activeDraftImage) && draftUsePhoto,
    });

    if (applyDetectedNumber && detectedIdFromQr && onStudentNumberDetected) {
      onStudentNumberDetected(detectedIdFromQr);
    }

    onToast(
      finalQr
        ? 'Portrait Virtual ID & replaced QR saved privately on this device'
        : 'Portrait Virtual ID saved privately on this device',
      'success'
    );
    onClose();
  };

  const handleClearVault = () => {
    clearVirtualIdVault();
    setDraftDigitalImage(null);
    setDraftOriginalImage(null);
    setRawSourceImage(null);
    setDetectedBounds(null);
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
  const canSave = Boolean(activeDraftImage || (replaceAccountQr && draftQr));

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title="Virtual School ID Studio"
      subtitle="Portrait auto-crop, digital finish & School ID QR sync"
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
                Auto-cropping, digitalization, and QR scanning happen{' '}
                <strong>100% locally inside your browser</strong> — never uploaded to any server or cloud database. Delete anytime in one tap.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-1.5 pt-0.5 text-[10.5px] font-semibold text-emerald-800 dark:text-emerald-300">
            <span className="inline-flex items-center gap-1 rounded-lg bg-white/80 dark:bg-emerald-500/15 px-2 py-0.5">
              <LockKey className="h-3 w-3" weight="fill" aria-hidden="true" />
              Zero Cloud Upload
            </span>
            <span className="inline-flex items-center gap-1 rounded-lg bg-white/80 dark:bg-emerald-500/15 px-2 py-0.5">
              <Crop className="h-3 w-3" weight="bold" aria-hidden="true" />
              Smart Auto-Crop
            </span>
            <span className="inline-flex items-center gap-1 rounded-lg bg-white/80 dark:bg-emerald-500/15 px-2 py-0.5">
              <QrCode className="h-3 w-3" weight="bold" aria-hidden="true" />
              Offline QR Scanner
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

        {/* PORTRAIT Live Camera Viewfinder */}
        {cameraMode ? (
          <div className="rounded-2xl overflow-hidden bg-[#071433] border border-slate-700/80 shadow-lg space-y-3 p-3.5">
            {/* Clean Header Bar ABOVE Viewfinder (zero overlap on guide frame!) */}
            <div className="flex items-center justify-between gap-2">
              <span
                className={`inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1 text-[11px] font-bold ${
                  liveQrDetected
                    ? 'bg-emerald-500 text-white'
                    : 'bg-white/10 text-blue-100'
                }`}
              >
                <QrCode className="h-3.5 w-3.5 shrink-0" weight="bold" aria-hidden="true" />
                <span>
                  {liveQrDetected
                    ? 'QR Code Detected!'
                    : cameraMode === 'qr-only'
                    ? 'Point camera at School ID QR'
                    : 'Portrait ID Mode · Auto-crops off-center IDs'}
                </span>
              </span>
              <button
                type="button"
                onClick={stopCamera}
                aria-label="Close camera viewfinder"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/12 text-white hover:bg-white/20 cursor-pointer"
              >
                <X className="h-4 w-4" weight="bold" aria-hidden="true" />
              </button>
            </div>

            {/* Vertical Portrait CR80 Viewfinder (54:85.6 ratio) */}
            <div
              data-testid="portrait-id-viewfinder"
              className={`relative mx-auto w-full overflow-hidden rounded-2xl bg-black border border-white/10 ${
                cameraMode === 'qr-only'
                  ? 'max-w-[260px] aspect-square'
                  : 'max-w-[250px] aspect-[54/85.6]'
              }`}
            >
              <video
                ref={videoRef}
                playsInline
                muted
                autoPlay
                className="h-full w-full object-cover"
              />

              {/* Crisp Corner Alignment Brackets (non-obstructive) */}
              <div className="pointer-events-none absolute inset-3.5">
                <div className="absolute top-0 left-0 h-7 w-7 rounded-tl-xl border-t-[3px] border-l-[3px] border-[#FACC15]" />
                <div className="absolute top-0 right-0 h-7 w-7 rounded-tr-xl border-t-[3px] border-r-[3px] border-[#FACC15]" />
                <div className="absolute bottom-0 left-0 h-7 w-7 rounded-bl-xl border-b-[3px] border-l-[3px] border-[#FACC15]" />
                <div className="absolute bottom-0 right-0 h-7 w-7 rounded-br-xl border-b-[3px] border-r-[3px] border-[#FACC15]" />
                <div className="absolute inset-0 rounded-xl border border-dashed border-[#FACC15]/45" />
              </div>

              {cameraMode === 'id-capture' && (
                <div className="pointer-events-none absolute inset-x-0 bottom-2.5 flex justify-center">
                  <span className="rounded-full bg-[#060E21]/85 px-2.5 py-0.5 text-[10px] font-bold tracking-wide text-[#FEF08A] uppercase">
                    Vertical UMak ID
                  </span>
                </div>
              )}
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
                  disabled={isProcessing}
                  onClick={handleCapturePhoto}
                  className="flex-1 inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#FACC15] px-4 text-xs font-extrabold text-[#0B1F4B] hover:bg-[#FEF08A] active:scale-[0.97] transition cursor-pointer disabled:opacity-60"
                >
                  <Camera className="h-4.5 w-4.5" weight="fill" aria-hidden="true" />
                  <span>Capture &amp; Auto-Crop ID</span>
                </button>
              ) : (
                <p className="flex-1 text-center text-xs font-medium text-blue-100">
                  Hold steady — QR auto-captures once recognized.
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
              className="flex min-h-[56px] flex-col items-center justify-center gap-1 rounded-2xl bg-[#1D4ED8] px-3 py-2.5 text-white shadow-md shadow-blue-600/20 hover:bg-[#1E40AF] active:scale-[0.97] transition cursor-pointer disabled:opacity-50"
            >
              <Camera className="h-5 w-5" weight="duotone" aria-hidden="true" />
              <span className="text-xs font-bold">Capture Portrait ID</span>
            </button>
            <button
              type="button"
              disabled={isProcessing}
              onClick={() => frontFileInputRef.current?.click()}
              className="flex min-h-[56px] flex-col items-center justify-center gap-1 rounded-2xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-white/6 px-3 py-2.5 text-slate-900 dark:text-white hover:bg-slate-100 dark:hover:bg-white/12 active:scale-[0.97] transition cursor-pointer disabled:opacity-50"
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
            <span>Auto-cropping, digitizing ID &amp; scanning QR on-device...</span>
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

        {/* PORTRAIT Auto-Cropped & Digitized School ID Preview */}
        {activeDraftImage && (
          <div className="rounded-2xl bg-slate-50 dark:bg-white/5 border border-slate-200/80 dark:border-white/10 p-3.5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <IdentificationCard className="h-4.5 w-4.5 shrink-0 text-[#1D4ED8] dark:text-[#FACC15]" weight="duotone" aria-hidden="true" />
                <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                  Portrait Virtual School ID
                </p>
                {autoCroppedFlag && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 dark:bg-emerald-500/20 px-2 py-0.5 text-[10px] font-bold text-emerald-800 dark:text-emerald-300 shrink-0">
                    Auto-Cropped
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() => {
                  setDraftDigitalImage(null);
                  setDraftOriginalImage(null);
                  setRawSourceImage(null);
                }}
                className="text-[11px] font-semibold text-rose-600 dark:text-rose-400 hover:underline cursor-pointer shrink-0"
              >
                Remove
              </button>
            </div>

            {/* Portrait CR80 Card Display */}
            <div className="flex justify-center py-1">
              <div
                data-testid="portrait-id-preview"
                className="relative w-[190px] sm:w-[214px] aspect-[54/85.6] overflow-hidden rounded-2xl border-2 border-[#1D4ED8]/25 dark:border-[#FACC15]/35 bg-[#0B1F4B] shadow-lg"
              >
                <img
                  src={activeDraftImage}
                  alt="Digitized Portrait UMak School ID preview"
                  className="h-full w-full object-cover"
                />
                {/* Subtle studio sheen highlight */}
                {useDigitalFilter && (
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 bg-gradient-to-tr from-transparent via-white/5 to-white/15"
                  />
                )}
              </div>
            </div>

            {/* Instant Digital Studio Controls (Enhance / Rotate / Fine-Tune Crop) */}
            {rawSourceImage && (
              <div className="space-y-2.5">
                <div className="grid grid-cols-3 gap-1.5">
                  <button
                    type="button"
                    onClick={() => setUseDigitalFilter((prev) => !prev)}
                    className={`inline-flex min-h-[38px] items-center justify-center gap-1 rounded-xl border px-2 text-[11px] font-bold transition cursor-pointer ${
                      useDigitalFilter
                        ? 'bg-[#1D4ED8] border-[#1D4ED8] text-white'
                        : 'bg-white dark:bg-white/8 border-slate-200 dark:border-white/15 text-slate-700 dark:text-slate-200'
                    }`}
                  >
                    <MagicWand className="h-3.5 w-3.5" weight="duotone" aria-hidden="true" />
                    <span>{useDigitalFilter ? 'Digital On' : 'Original'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleRotate90}
                    className="inline-flex min-h-[38px] items-center justify-center gap-1 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-white/8 px-2 text-[11px] font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/15 transition cursor-pointer"
                  >
                    <ArrowClockwise className="h-3.5 w-3.5 text-[#1D4ED8] dark:text-[#FACC15]" weight="bold" aria-hidden="true" />
                    <span>Rotate 90°</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowCropTools((prev) => !prev)}
                    className={`inline-flex min-h-[38px] items-center justify-center gap-1 rounded-xl border px-2 text-[11px] font-bold transition cursor-pointer ${
                      showCropTools
                        ? 'bg-amber-100 dark:bg-amber-400/20 border-amber-300 dark:border-amber-400/35 text-amber-900 dark:text-[#FEF08A]'
                        : 'bg-white dark:bg-white/8 border-slate-200 dark:border-white/15 text-slate-700 dark:text-slate-200'
                    }`}
                  >
                    <SlidersHorizontal className="h-3.5 w-3.5" weight="bold" aria-hidden="true" />
                    <span>Adjust</span>
                  </button>
                </div>

                {showCropTools && (
                  <div className="rounded-xl bg-white dark:bg-[#0B1733] border border-slate-200 dark:border-white/10 p-3 space-y-2.5 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-slate-700 dark:text-slate-200">
                        Fine-Tune Auto-Crop
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          void applyManualRecrop({
                            zoom: 1,
                            offsetX: 0,
                            offsetY: 0,
                            rotationDeg: detectedBounds?.needsRotate90 ? 90 : 0,
                          })
                        }
                        className="text-[11px] font-semibold text-[#1D4ED8] dark:text-[#FACC15] hover:underline cursor-pointer"
                      >
                        Reset
                      </button>
                    </div>
                    <label className="block space-y-1">
                      <span className="flex justify-between text-[11px] text-slate-500 dark:text-slate-400">
                        <span>Zoom</span>
                        <span className="font-mono">{cropAdjust.zoom.toFixed(2)}×</span>
                      </span>
                      <input
                        type="range"
                        min={0.8}
                        max={1.8}
                        step={0.05}
                        value={cropAdjust.zoom}
                        onChange={(e) =>
                          void applyManualRecrop({
                            ...cropAdjust,
                            zoom: parseFloat(e.target.value),
                          })
                        }
                        className="w-full accent-[#1D4ED8]"
                      />
                    </label>
                    <div className="grid grid-cols-2 gap-3">
                      <label className="block space-y-1">
                        <span className="text-[11px] text-slate-500 dark:text-slate-400">
                          Left / Right
                        </span>
                        <input
                          type="range"
                          min={-0.25}
                          max={0.25}
                          step={0.02}
                          value={cropAdjust.offsetX}
                          onChange={(e) =>
                            void applyManualRecrop({
                              ...cropAdjust,
                              offsetX: parseFloat(e.target.value),
                            })
                          }
                          className="w-full accent-[#1D4ED8]"
                        />
                      </label>
                      <label className="block space-y-1">
                        <span className="text-[11px] text-slate-500 dark:text-slate-400">
                          Up / Down
                        </span>
                        <input
                          type="range"
                          min={-0.25}
                          max={0.25}
                          step={0.02}
                          value={cropAdjust.offsetY}
                          onChange={(e) =>
                            void applyManualRecrop({
                              ...cropAdjust,
                              offsetY: parseFloat(e.target.value),
                            })
                          }
                          className="w-full accent-[#1D4ED8]"
                        />
                      </label>
                    </div>
                  </div>
                )}
              </div>
            )}

            <label className="flex items-center justify-between gap-3 pt-1 cursor-pointer">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-200">
                Show this digitized portrait ID on my Virtual ID card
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
                When you capture or upload your ID, UMak One automatically checks for a QR code. If your QR code is on the <strong>back of your School ID</strong>, scan or upload it here:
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
