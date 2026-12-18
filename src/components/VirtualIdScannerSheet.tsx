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
  Image as ImageIcon,
  LockKey,
  MagicWand,
  QrCode,
  ShieldCheck,
  Sparkle,
  Trash,
  UploadSimple,
  WarningCircle,
  X,
} from '@phosphor-icons/react';
import {
  captureSchoolIdFromVideo,
  cropPortraitPhotoFromDataUrl,
  extractQrFromUploadedFile,
  fileToCompactDataUrl,
  processUploadedSchoolIdFile,
  recropSchoolIdFromQuad,
  scanLiveVideoFrameForQr,
} from '../lib/virtualIdBrowser';
import {
  buildScannableQrSvgData,
  extractStudentNumberFromQr,
  maskSensitiveQrPreview,
  parseStudentDetailsFromQrPayload,
  quadFromRect,
  type CardQuad,
  type DetectedCardBounds,
  type NormalizedQrResult,
} from '../lib/virtualIdScanner';
import { runOnDeviceBackIdOcr, runOnDeviceFrontIdOcr } from '../lib/umakIdOcr';
import {
  resolveCollegeFromAcronym,
  UMAK_ID_COLLEGE_OPTIONS,
} from '../lib/umakIdPreset';
import { useUmakStore } from '../lib/store';
import { isTeacherRole } from '../lib/umakLogic';
import { BottomSheet } from './BottomSheet';
import { CollegeLogoBadge } from './CollegeLogoBadge';
import { IdCornerCropEditor } from './IdCornerCropEditor';
import { UmakIdPresetCard } from './UmakIdPresetCard';

export interface ExtractedProfileUpdate {
  studentName: string;
  studentNumber: string;
  college: string;
  program: string;
}

interface VirtualIdScannerSheetProps {
  open: boolean;
  onClose: () => void;
  onToast: (msg: string, tone?: 'default' | 'success' | 'info') => void;
  onStudentNumberDetected?: (studentNum: string) => void;
  onExtractedProfileApply?: (details: ExtractedProfileUpdate) => void;
  onVaultCleared?: () => void | Promise<void>;
}

type CameraMode = 'id-capture' | 'back-capture' | 'qr-only' | null;
type PreviewTab = 'front-preset' | 'back-preset' | 'raw-photo';

export const VirtualIdScannerSheet: React.FC<VirtualIdScannerSheetProps> = ({
  open,
  onClose,
  onToast,
  onStudentNumberDetected,
  onExtractedProfileApply,
  onVaultCleared,
}) => {
  const {
    studentNumber,
    studentName,
    college,
    program,
    yearLevel,
    email,
    photoURL,
    customIdFrontImage,
    customPortraitPhoto,
    customCollegeAcronym,
    emergencyContactName,
    emergencyContactAddress,
    emergencyContactPhone,
    customQrPayload,
    customQrSourceLabel,
    saveVirtualIdVault,
    clearVirtualIdVault,
  } = useUmakStore(
    useShallow((s) => ({
      studentNumber: s.studentNumber,
      studentName: s.studentName,
      college: s.college,
      program: s.program,
      yearLevel: s.yearLevel,
      email: s.email,
      photoURL: s.photoURL,
      customIdFrontImage: s.customIdFrontImage,
      customPortraitPhoto: s.customPortraitPhoto,
      customCollegeAcronym: s.customCollegeAcronym,
      emergencyContactName: s.emergencyContactName,
      emergencyContactAddress: s.emergencyContactAddress,
      emergencyContactPhone: s.emergencyContactPhone,
      customQrPayload: s.customQrPayload,
      customQrSourceLabel: s.customQrSourceLabel,
      saveVirtualIdVault: s.saveVirtualIdVault,
      clearVirtualIdVault: s.clearVirtualIdVault,
    }))
  );
  const isFaculty = isTeacherRole(yearLevel);

  // Raw & cropped photo state
  const [draftDigitalImage, setDraftDigitalImage] = useState<string | null>(null);
  const [draftOriginalImage, setDraftOriginalImage] = useState<string | null>(null);
  const [rawSourceImage, setRawSourceImage] = useState<string | null>(null);
  const [rawSourceAspect, setRawSourceAspect] = useState<number>(0.75);
  const [detectedBounds, setDetectedBounds] = useState<DetectedCardBounds | null>(null);
  const [activeQuad, setActiveQuad] = useState<CardQuad | null>(null);
  const [rotationDeg, setRotationDeg] = useState<0 | 90 | 180 | 270>(0);
  const [useDigitalFilter, setUseDigitalFilter] = useState(true);
  const [showCornerEditor, setShowCornerEditor] = useState(false);

  // Digitalized UMak ID Preset extracted & editable fields
  const [previewTab, setPreviewTab] = useState<PreviewTab>('front-preset');
  const [draftFullName, setDraftFullName] = useState(studentName);
  const [draftStudentNumber, setDraftStudentNumber] = useState(studentNumber ?? '');
  const [draftCollegeAcronym, setDraftCollegeAcronym] = useState('');
  const [draftCollegeFullName, setDraftCollegeFullName] = useState(college);
  const [draftProgram, setDraftProgram] = useState(program);
  const [draftPortraitPhoto, setDraftPortraitPhoto] = useState<string | null>(null);

  // Back-of-ID Emergency Contact fields
  const [draftEmergencyName, setDraftEmergencyName] = useState('');
  const [draftEmergencyAddress, setDraftEmergencyAddress] = useState('');
  const [draftEmergencyPhone, setDraftEmergencyPhone] = useState('');

  // QR replacement state
  const [draftQr, setDraftQr] = useState<string | null>(null);
  const [draftQrSource, setDraftQrSource] = useState<string | null>(null);
  const [replaceAccountQr, setReplaceAccountQr] = useState(true);
  const [syncToProfile, setSyncToProfile] = useState(true);

  const [isProcessing, setIsProcessing] = useState(false);
  const [processingLabel, setProcessingLabel] = useState('');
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
  const backIdFileInputRef = useRef<HTMLInputElement | null>(null);
  const qrFileInputRef = useRef<HTMLInputElement | null>(null);
  const portraitFileInputRef = useRef<HTMLInputElement | null>(null);
  const [useCustomCollegeInput, setUseCustomCollegeInput] = useState(false);

  const activeRawPhoto = useDigitalFilter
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
      const resolvedCol = resolveCollegeFromAcronym(customCollegeAcronym || college);
      setDraftDigitalImage(customIdFrontImage);
      setDraftOriginalImage(customIdFrontImage);
      setRawSourceImage(null);
      setDetectedBounds(null);
      setActiveQuad(null);
      setRotationDeg(0);
      setUseDigitalFilter(true);
      setShowCornerEditor(false);
      setPreviewTab('front-preset');

      setDraftFullName(studentName || 'Makati Heron');
      setDraftStudentNumber(studentNumber ?? 'K12345678');
      const initAcronym = (customCollegeAcronym || resolvedCol.acronym).toUpperCase();
      setDraftCollegeAcronym(initAcronym);
      setDraftCollegeFullName(college || resolvedCol.fullName);
      setUseCustomCollegeInput(
        Boolean(initAcronym) && !UMAK_ID_COLLEGE_OPTIONS.some((o) => o.acronym === initAcronym)
      );
      setDraftProgram(program || 'Bachelor of Science in Information Technology');
      setDraftPortraitPhoto(customPortraitPhoto || null);

      setDraftEmergencyName(emergencyContactName || '');
      setDraftEmergencyAddress(emergencyContactAddress || '');
      setDraftEmergencyPhone(emergencyContactPhone || '');

      setDraftQr(customQrPayload);
      setDraftQrSource(customQrSourceLabel);
      setReplaceAccountQr(Boolean(customQrPayload));
      setSyncToProfile(true);
      setScanNote(null);
      setScanError(null);
      setCameraError(null);
    } else {
      stopCamera();
    }
  }, [
    open,
    studentName,
    studentNumber,
    college,
    program,
    customIdFrontImage,
    customPortraitPhoto,
    customCollegeAcronym,
    emergencyContactName,
    emergencyContactAddress,
    emergencyContactPhone,
    customQrPayload,
    customQrSourceLabel,
    stopCamera,
  ]);

  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
      }
    };
  }, []);

  const applyQuadTransform = useCallback(
    async (nextQuad: CardQuad, nextRot: 0 | 90 | 180 | 270, closeEditor = false) => {
      setActiveQuad(nextQuad);
      setRotationDeg(nextRot);
      if (!rawSourceImage) return;
      setIsProcessing(true);
      setProcessingLabel('Straightening ID crop...');
      try {
        const updated = await recropSchoolIdFromQuad(
          rawSourceImage,
          nextQuad,
          nextRot,
          !draftQr
        );
        setDraftDigitalImage(updated.digitalDataUrl);
        setDraftOriginalImage(updated.originalCroppedDataUrl);
        try {
          const updatedPortrait = await cropPortraitPhotoFromDataUrl(
            updated.originalCroppedDataUrl,
            updated.portraitBox
          );
          setDraftPortraitPhoto(updatedPortrait);
        } catch {
          // Non-fatal
        }
        if (updated.qr?.valid && !draftQr) {
          setDraftQr(updated.qr.payload);
          setDraftQrSource('Auto-extracted from Cropped ID');
          setReplaceAccountQr(true);
          const qrDetails = updated.qr.parsedDetails;
          if (qrDetails?.studentNumber) {
            setDraftStudentNumber(qrDetails.studentNumber);
          }
          if (qrDetails?.fullName) {
            setDraftFullName(qrDetails.fullName);
          }
          if (qrDetails?.collegeAcronym) {
            setDraftCollegeAcronym(qrDetails.collegeAcronym);
            setDraftCollegeFullName(
              qrDetails.collegeFullName || resolveCollegeFromAcronym(qrDetails.collegeAcronym).fullName
            );
            setUseCustomCollegeInput(
              !UMAK_ID_COLLEGE_OPTIONS.some((o) => o.acronym === qrDetails.collegeAcronym)
            );
          }
          if (qrDetails?.program) {
            setDraftProgram(qrDetails.program);
          }
        }
        if (closeEditor) {
          setShowCornerEditor(false);
          onToast('Corner crop & 1x1 portrait updated!', 'success');
        }
      } catch {
        setScanError('Could not update crop. Please try adjusting the corners again.');
      } finally {
        setIsProcessing(false);
        setProcessingLabel('');
      }
    },
    [rawSourceImage, draftQr, onToast]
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
          'Live camera preview is not supported in this browser. Tap "Upload Front ID" or use your camera picker instead.'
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
              width: { ideal: 720 },
              height: { ideal: 1280 },
              aspectRatio: { ideal: 54 / 85.6 },
            },
            audio: false,
          });
        } catch {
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
          'Camera permission was denied or no camera is available. You can upload your UMak ID photo below instead.'
        );
      }
    },
    [facingMode]
  );

  const applyScannedQrResult = useCallback(
    (found: NormalizedQrResult, sourceLabel: string, notifyUser = true) => {
      setDraftQr(found.payload);
      setDraftQrSource(sourceLabel);
      setReplaceAccountQr(true);

      const details = found.parsedDetails ?? parseStudentDetailsFromQrPayload(found.payload);
      const filledLabels: string[] = [];

      if (details.studentNumber) {
        setDraftStudentNumber(details.studentNumber);
        filledLabels.push('Student No.');
      }
      if (details.fullName) {
        setDraftFullName(details.fullName);
        filledLabels.push('Full Name');
      }
      if (details.collegeAcronym) {
        setDraftCollegeAcronym(details.collegeAcronym);
        setDraftCollegeFullName(
          details.collegeFullName || resolveCollegeFromAcronym(details.collegeAcronym).fullName
        );
        setUseCustomCollegeInput(
          !UMAK_ID_COLLEGE_OPTIONS.some((o) => o.acronym === details.collegeAcronym)
        );
        filledLabels.push('College');
      }
      if (details.program) {
        setDraftProgram(details.program);
        filledLabels.push('Program');
      }

      if (!notifyUser) return;

      if (filledLabels.length >= 2) {
        setScanNote(
          `School ID QR scanned! Automatically filled ${filledLabels.join(', ')} from your QR code and embedded it on your Digital ID.`
        );
        onToast(`Auto-filled ${filledLabels.join(', ')} from ID QR!`, 'success');
      } else if (details.studentNumber) {
        setScanNote(
          `School ID QR captured & Student No. (${details.studentNumber}) auto-filled! This QR only stores your ID number — use Capture/Upload Front ID or edit below to complete your Name, College, Program, and 1×1 photo.`
        );
        onToast(`QR scanned — Student No. ${details.studentNumber} auto-filled!`, 'success');
      } else {
        setScanNote(
          'Official School ID QR captured and embedded on your Digital ID! Physical UMak ID QR codes protect personal details behind an encrypted/portal verification code — tap Capture Front ID or Upload Front ID to auto-read your printed Name, College, Program, and 1×1 photo on-device.'
        );
        onToast('Official School ID QR embedded! Scan Front ID to auto-fill text.', 'info');
      }
    },
    [onToast]
  );

  // Lightweight live QR polling
  useEffect(() => {
    if (!cameraMode) return;
    if (!scratchCanvasRef.current) {
      scratchCanvasRef.current = document.createElement('canvas');
    }

    const pollMs = cameraMode === 'qr-only' ? 500 : 950;
    const interval = window.setInterval(() => {
      const video = videoRef.current;
      const canvas = scratchCanvasRef.current;
      if (!video || !canvas) return;
      const found = scanLiveVideoFrameForQr(video, canvas);
      if (found?.valid) {
        setLiveQrDetected(found.payload);
        if (cameraMode === 'qr-only') {
          applyScannedQrResult(found, 'Scanned via Live Camera', true);
          stopCamera();
        }
      }
    }, pollMs);

    return () => window.clearInterval(interval);
  }, [applyScannedQrResult, cameraMode, stopCamera]);

  /**
   * Unified Front ID pipeline:
   * 1) Local portrait auto-crop + jsQR extraction
   * 2) Automatic detail + 1x1 portrait headshot extraction -> populates Digitalized UMak ID Preset
   */
  const runFrontDigitizeFlow = async (
    result: ReturnType<typeof captureSchoolIdFromVideo>,
    sourceKind: 'capture' | 'upload'
  ) => {
    setDraftDigitalImage(result.digitalDataUrl);
    setDraftOriginalImage(result.originalCroppedDataUrl);
    setRawSourceImage(result.rawSourceDataUrl);
    setRawSourceAspect(result.rawSourceAspect);
    setDetectedBounds(result.bounds);
    setActiveQuad(result.quad);
    setRotationDeg(result.appliedRotation);
    setUseDigitalFilter(true);
    setShowCornerEditor(false);
    setPreviewTab('front-preset');

    const detectedQr = result.qr?.valid
      ? result.qr.payload
      : sourceKind === 'capture'
      ? liveQrDetected
      : null;

    const idFromQr = detectedQr
      ? result.qr?.extractedStudentNumber ?? extractStudentNumberFromQr(detectedQr)
      : null;

    if (detectedQr) {
      const qrResult: NormalizedQrResult =
        result.qr?.valid
          ? result.qr
          : {
              valid: true,
              payload: detectedQr,
              maskedPreview: maskSensitiveQrPreview(detectedQr),
              extractedStudentNumber: idFromQr,
              parsedDetails: parseStudentDetailsFromQrPayload(detectedQr),
            };
      applyScannedQrResult(
        qrResult,
        sourceKind === 'capture'
          ? 'Auto-extracted from Captured UMak ID'
          : 'Auto-extracted from Uploaded UMak ID',
        false
      );
    }

    // 1. Lock in our border-snapped 1x1 portrait from the straightened upright card (100% on-device)
    try {
      const borderPortrait = await cropPortraitPhotoFromDataUrl(
        result.originalCroppedDataUrl,
        result.portraitBox,
        result.portraitDetected
      );
      setDraftPortraitPhoto(borderPortrait);
    } catch {
      // Non-fatal: student can still replace portrait photo manually
    }

    // 2. Run 100% on-device OCR directly inside the browser (zero servers, zero external AI APIs)
    setProcessingLabel('Reading UMak ID details on-device...');
    try {
      const localExt = await runOnDeviceFrontIdOcr(
        result.originalCroppedDataUrl,
        result.portraitBox,
        idFromQr
      );

      if (localExt.fullName) setDraftFullName(localExt.fullName);
      if (localExt.studentNumber) setDraftStudentNumber(localExt.studentNumber);
      if (localExt.collegeAcronym) {
        setDraftCollegeAcronym(localExt.collegeAcronym);
        setDraftCollegeFullName(
          localExt.collegeFullName || resolveCollegeFromAcronym(localExt.collegeAcronym).fullName
        );
        setUseCustomCollegeInput(
          !UMAK_ID_COLLEGE_OPTIONS.some((o) => o.acronym === localExt.collegeAcronym)
        );
      }
      if (localExt.program) setDraftProgram(localExt.program);

      const localCount = [
        localExt.fullName,
        localExt.studentNumber,
        localExt.collegeAcronym,
        localExt.program,
      ].filter(Boolean).length;

      if (localCount >= 2) {
        setScanNote(
          detectedQr
            ? 'UMak ID details, 1x1 portrait, and QR code were extracted locally on your device! Review below and tap Save.'
            : 'UMak ID details and 1x1 portrait were extracted locally on your device! Review below and tap Save.'
        );
        onToast('Digitalized UMak ID ready!', 'success');
      } else {
        setScanNote(
          detectedQr
            ? 'School ID QR and 1x1 portrait extracted! Verify or complete any blurry text fields below.'
            : '1x1 portrait cropped — review or complete your UMak ID details below.'
        );
        onToast(
          detectedQr ? 'School ID QR & 1x1 photo ready! Review details.' : 'Photo captured — verify details below.',
          'info'
        );
      }
    } catch {
      setScanNote(
        detectedQr
          ? 'School ID QR and 1x1 portrait extracted! Review or edit your UMak ID details below.'
          : '1x1 portrait cropped — review or edit your UMak ID details below.'
      );
      onToast(
        detectedQr ? 'School ID QR detected! Review your Digital ID details.' : 'Photo captured — verify details below.',
        'info'
      );
    }
  };

  const handleCapturePhoto = () => {
    const video = videoRef.current;
    if (!video) return;
    const activeMode = cameraMode;
    setIsProcessing(true);
    setProcessingLabel(
      activeMode === 'back-capture'
        ? 'Reading Back of UMak ID (Emergency Contact)...'
        : 'Capturing & scanning your UMak ID...'
    );
    setScanError(null);

    window.requestAnimationFrame(() => {
      void (async () => {
        try {
          const result = captureSchoolIdFromVideo(video);
          stopCamera();
          if (activeMode === 'back-capture') {
            await runBackExtractFlow(result.rawSourceDataUrl, result.qr?.valid ? result.qr.payload : null);
          } else {
            await runFrontDigitizeFlow(result, 'capture');
          }
        } catch {
          setScanError('Could not capture photo from camera. Please try again or upload an image.');
        } finally {
          setIsProcessing(false);
          setProcessingLabel('');
        }
      })();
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
    setProcessingLabel('Scanning UMak ID photo & QR code...');
    setScanError(null);
    setScanNote(null);

    try {
      const result = await processUploadedSchoolIdFile(file);
      await runFrontDigitizeFlow(result, 'upload');
    } catch {
      setScanError('Unable to read that image. Please try another photo of your UMak ID.');
    } finally {
      setIsProcessing(false);
      setProcessingLabel('');
    }
  };

  const runBackExtractFlow = async (backDataUrl: string, detectedQrPayload: string | null) => {
    setPreviewTab('back-preset');
    if (detectedQrPayload) {
      setDraftQr(detectedQrPayload);
      setDraftQrSource('Extracted from Back of UMak ID');
      setReplaceAccountQr(true);
    }

    // 100% on-device Back ID OCR (no server uploads, works offline)
    setProcessingLabel('Reading emergency contact on-device...');
    try {
      const localBack = await runOnDeviceBackIdOcr(backDataUrl);
      if (localBack.emergencyName) setDraftEmergencyName(localBack.emergencyName);
      if (localBack.emergencyAddress) setDraftEmergencyAddress(localBack.emergencyAddress);
      if (localBack.emergencyContact) setDraftEmergencyPhone(localBack.emergencyContact);

      if (localBack.emergencyName || localBack.emergencyContact) {
        setScanNote('Emergency contact details were extracted locally on your device! Review below and tap Save.');
        onToast('Back of UMak ID extracted!', 'success');
      } else if (detectedQrPayload) {
        setScanNote('School ID QR code extracted from the back of your ID!');
        onToast('School ID QR extracted!', 'success');
      } else {
        setScanNote('Back of ID scanned — verify or type your emergency contact details below.');
      }
    } catch {
      if (detectedQrPayload) {
        setScanNote('School ID QR code extracted from the back of your ID!');
        onToast('School ID QR extracted!', 'success');
      } else {
        setScanNote('Back of ID scanned — verify or type your emergency contact details below.');
      }
    }
  };

  const handleBackIdUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setIsProcessing(true);
    setProcessingLabel('Reading Back of UMak ID & checking QR...');
    setScanError(null);

    try {
      const [qr, compactBack] = await Promise.all([
        extractQrFromUploadedFile(file),
        fileToCompactDataUrl(file, 960, 0.82),
      ]);
      if (qr?.valid) {
        applyScannedQrResult(qr, 'Extracted from Back of UMak ID', false);
      }
      await runBackExtractFlow(compactBack, qr?.valid ? qr.payload : null);
    } catch {
      setScanError('Unable to process that Back ID image. Please try a clearer photo.');
    } finally {
      setIsProcessing(false);
      setProcessingLabel('');
    }
  };

  const handleQrImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setScanError('Please choose a valid image containing your School ID QR code.');
      return;
    }

    setIsProcessing(true);
    setProcessingLabel('Scanning School ID QR code on-device...');
    setScanError(null);
    setScanNote(null);

    try {
      const qr = await extractQrFromUploadedFile(file);
      if (qr?.valid) {
        setPreviewTab('front-preset');
        applyScannedQrResult(qr, 'Scanned from Uploaded QR Image', true);
      } else {
        setScanError(
          'No readable QR code was detected in that photo. Try a closer, glare-free photo of the QR code or use Scan ID QR with your camera.'
        );
      }
    } catch {
      setScanError('Could not read that QR image. Please try another clearer photo.');
    } finally {
      setIsProcessing(false);
      setProcessingLabel('');
    }
  };

  const handlePortraitPhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const compact = await fileToCompactDataUrl(file, 420, 0.88);
      setDraftPortraitPhoto(compact);
      setPreviewTab('front-preset');
      onToast('1x1 ID portrait photo updated!', 'success');
    } catch {
      setScanError('Could not load that portrait image.');
    }
  };

  const handleRotate90 = () => {
    if (!activeQuad) return;
    const nextRot = ((rotationDeg + 90) % 360) as 0 | 90 | 180 | 270;
    void applyQuadTransform(activeQuad, nextRot, false);
  };

  const handleSave = () => {
    const finalQr = replaceAccountQr && draftQr ? draftQr : null;
    const resolvedCollege = resolveCollegeFromAcronym(
      draftCollegeAcronym.trim() || draftCollegeFullName.trim() || college
    );
    const cleanName = draftFullName.trim() || studentName || 'Makati Heron';
    const cleanNum = (draftStudentNumber.trim() || studentNumber || 'K12345678').toUpperCase();
    const cleanProgram = draftProgram.trim() || program;

    const cleanCollege = draftCollegeFullName.trim() || resolvedCollege.fullName;

    saveVirtualIdVault({
      customIdFrontImage: activeRawPhoto,
      customPortraitPhoto: draftPortraitPhoto,
      customCollegeAcronym: resolvedCollege.acronym,
      emergencyContactName: draftEmergencyName.trim(),
      emergencyContactAddress: draftEmergencyAddress.trim(),
      emergencyContactPhone: draftEmergencyPhone.trim(),
      customQrPayload: finalQr,
      customQrSourceLabel: finalQr ? draftQrSource || 'UMak School ID QR' : null,
      usePhotoIdAsFront: true,
      idDisplayMode: 'preset',
      profileOverride: syncToProfile
        ? {
            studentName: cleanName,
            studentNumber: cleanNum,
            college: cleanCollege,
            program: cleanProgram,
          }
        : undefined,
    });

    if (syncToProfile) {
      if (onExtractedProfileApply) {
        onExtractedProfileApply({
          studentName: cleanName,
          studentNumber: cleanNum,
          college: cleanCollege,
          program: cleanProgram,
        });
      } else if (onStudentNumberDetected && cleanNum !== studentNumber) {
        onStudentNumberDetected(cleanNum);
      }
    }

    onToast(
      finalQr
        ? 'Digitalized UMak ID & School ID QR saved to your account'
        : 'Digitalized UMak ID saved to your account',
      'success'
    );
    onClose();
  };

  const handleClearVault = () => {
    clearVirtualIdVault();
    void onVaultCleared?.();
    setDraftDigitalImage(null);
    setDraftOriginalImage(null);
    setRawSourceImage(null);
    setDetectedBounds(null);
    setActiveQuad(null);
    setShowCornerEditor(false);
    setDraftPortraitPhoto(null);
    setDraftEmergencyName('');
    setDraftEmergencyAddress('');
    setDraftEmergencyPhone('');
    setDraftQr(null);
    setDraftQrSource(null);
    setReplaceAccountQr(false);
    setScanNote(null);
    setScanError(null);
    onToast('Saved Digitalized UMak ID removed & default QR restored', 'info');
  };

  const activeQrForPreview =
    replaceAccountQr && draftQr
      ? draftQr
      : `UMAK-ONE:${(draftStudentNumber || studentNumber || 'K12345678').toUpperCase()}:${email || 'student@umak.edu.ph'}`;

  const qrSvgPreview = useMemo(
    () => (draftQr ? buildScannableQrSvgData(draftQr) : null),
    [draftQr]
  );

  const hasSavedVault = Boolean(
    customIdFrontImage || customPortraitPhoto || customQrPayload || customCollegeAcronym
  );

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title="Digitalized UMak ID Studio"
      subtitle="Capture or upload your UMak ID to auto-fill the official digital preset"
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
            disabled={isProcessing || !draftFullName.trim() || !draftStudentNumber.trim()}
            onClick={handleSave}
            className="flex-1 inline-flex min-h-[48px] items-center justify-center gap-2 rounded-2xl bg-[#1D4ED8] px-4 text-sm font-bold text-white shadow-md shadow-blue-600/25 hover:bg-[#1E40AF] active:scale-[0.97] transition cursor-pointer disabled:opacity-50"
          >
            <CheckCircle className="h-4.5 w-4.5" weight="fill" aria-hidden="true" />
            <span>Save Digital UMak ID</span>
          </button>
        </div>
      }
    >
      <div className="space-y-4">
        {/* Honest Privacy & Data Safety Assurance */}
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
                100% On-Device — Your ID Never Leaves This Device
              </p>
              <p className="mt-0.5 text-[11.5px] text-emerald-900/90 dark:text-emerald-100/85 leading-relaxed">
                Your 1×1 portrait, text details, emergency contact, and QR code are scanned{' '}
                <strong>locally inside your browser</strong> and{' '}
                <strong>never uploaded to any server or external AI</strong>. Works completely offline.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-1.5 pt-0.5 text-[10.5px] font-semibold text-emerald-800 dark:text-emerald-300">
            <span className="inline-flex items-center gap-1 rounded-lg bg-white/80 dark:bg-emerald-500/15 px-2 py-0.5">
              <LockKey className="h-3 w-3" weight="fill" aria-hidden="true" />
              On-Device Vault
            </span>
            <span className="inline-flex items-center gap-1 rounded-lg bg-white/80 dark:bg-emerald-500/15 px-2 py-0.5">
              <Sparkle className="h-3 w-3" weight="fill" aria-hidden="true" />
              Auto-Fill UMak Preset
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
          aria-label="Upload Front UMak ID photo"
          onChange={(e) => void handleFrontUpload(e)}
          className="hidden"
        />
        <input
          ref={nativeCameraInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          aria-label="Capture UMak ID with device camera"
          onChange={(e) => void handleFrontUpload(e)}
          className="hidden"
        />
        <input
          ref={backIdFileInputRef}
          type="file"
          accept="image/*"
          aria-label="Upload Back of UMak ID photo"
          onChange={(e) => void handleBackIdUpload(e)}
          className="hidden"
        />
        <input
          ref={qrFileInputRef}
          type="file"
          accept="image/*"
          aria-label="Upload UMak ID QR code image"
          onChange={(e) => void handleQrImageUpload(e)}
          className="hidden"
        />
        <input
          ref={portraitFileInputRef}
          type="file"
          accept="image/*"
          aria-label="Upload 1x1 student portrait photo"
          onChange={(e) => void handlePortraitPhotoUpload(e)}
          className="hidden"
        />

        {/* PORTRAIT Live Camera Viewfinder */}
        {cameraMode ? (
          <div className="rounded-2xl overflow-hidden bg-[#071433] border border-slate-700/80 shadow-lg space-y-3 p-3.5">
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
                    : cameraMode === 'back-capture'
                    ? 'Capture Back of UMak ID (Emergency Info)'
                    : 'Capture Front UMak ID · Auto-fills Preset'}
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

            <div
              data-testid="portrait-id-viewfinder"
              className={`relative mx-auto w-full overflow-hidden rounded-2xl bg-black border border-white/10 ${
                cameraMode === 'qr-only'
                  ? 'max-w-[260px] aspect-square'
                  : 'max-w-[246px] aspect-[54/85.6]'
              }`}
            >
              <video
                ref={videoRef}
                playsInline
                muted
                autoPlay
                className="h-full w-full object-cover"
              />
              <div className="pointer-events-none absolute inset-3.5">
                <div className="absolute top-0 left-0 h-7 w-7 rounded-tl-xl border-t-[3px] border-l-[3px] border-[#FACC15]" />
                <div className="absolute top-0 right-0 h-7 w-7 rounded-tr-xl border-t-[3px] border-r-[3px] border-[#FACC15]" />
                <div className="absolute bottom-0 left-0 h-7 w-7 rounded-bl-xl border-b-[3px] border-l-[3px] border-[#FACC15]" />
                <div className="absolute bottom-0 right-0 h-7 w-7 rounded-br-xl border-b-[3px] border-r-[3px] border-[#FACC15]" />
                <div className="absolute inset-0 rounded-xl border border-dashed border-[#FACC15]/45" />
              </div>
              {cameraMode !== 'qr-only' && (
                <div className="pointer-events-none absolute inset-x-0 bottom-2.5 flex justify-center">
                  <span className="rounded-full bg-[#060E21]/85 px-2.5 py-0.5 text-[10px] font-bold tracking-wide text-[#FEF08A] uppercase">
                    {cameraMode === 'back-capture' ? 'Back of UMak ID' : 'Front of UMak ID'}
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
              {cameraMode !== 'qr-only' ? (
                <button
                  type="button"
                  disabled={isProcessing}
                  onClick={handleCapturePhoto}
                  className="flex-1 inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#FACC15] px-4 text-xs font-extrabold text-[#0B1F4B] hover:bg-[#FEF08A] active:scale-[0.97] transition cursor-pointer disabled:opacity-60"
                >
                  <Camera className="h-4.5 w-4.5" weight="fill" aria-hidden="true" />
                  <span>
                    {cameraMode === 'back-capture'
                      ? 'Capture Back & Extract'
                      : 'Capture & Auto-Digitize ID'}
                  </span>
                </button>
              ) : (
                <p className="flex-1 text-center text-xs font-medium text-blue-100">
                  Hold steady — QR auto-captures once recognized.
                </p>
              )}
            </div>
          </div>
        ) : (
          /* Primary Front Capture / Upload Buttons + Back of ID Option */
          <div className="space-y-2">
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={isProcessing}
                onClick={() => void startCamera('id-capture')}
                className="flex min-h-[56px] flex-col items-center justify-center gap-1 rounded-2xl bg-[#1D4ED8] px-3 py-2.5 text-white shadow-md shadow-blue-600/20 hover:bg-[#1E40AF] active:scale-[0.97] transition cursor-pointer disabled:opacity-50"
              >
                <Camera className="h-5 w-5" weight="duotone" aria-hidden="true" />
                <span className="text-xs font-bold">Capture Front ID</span>
              </button>
              <button
                type="button"
                disabled={isProcessing}
                onClick={() => frontFileInputRef.current?.click()}
                className="flex min-h-[56px] flex-col items-center justify-center gap-1 rounded-2xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-white/6 px-3 py-2.5 text-slate-900 dark:text-white hover:bg-slate-100 dark:hover:bg-white/12 active:scale-[0.97] transition cursor-pointer disabled:opacity-50"
              >
                <UploadSimple className="h-5 w-5 text-[#1D4ED8] dark:text-[#FACC15]" weight="duotone" aria-hidden="true" />
                <span className="text-xs font-bold">Upload Front ID</span>
              </button>
            </div>
            {/* Dedicated ID QR Auto-Fill Scanner Row */}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={isProcessing}
                onClick={() => void startCamera('qr-only')}
                className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl bg-amber-50 dark:bg-[#FACC15]/12 border border-amber-300/80 dark:border-[#FACC15]/30 px-2.5 text-[11.5px] font-bold text-amber-950 dark:text-[#FEF08A] hover:bg-amber-100 dark:hover:bg-[#FACC15]/20 active:scale-[0.98] transition cursor-pointer disabled:opacity-50"
              >
                <QrCode className="h-4 w-4 text-amber-700 dark:text-[#FACC15] shrink-0" weight="bold" aria-hidden="true" />
                <span>Scan ID QR</span>
              </button>
              <button
                type="button"
                disabled={isProcessing}
                onClick={() => qrFileInputRef.current?.click()}
                className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl bg-white dark:bg-white/6 border border-slate-200 dark:border-white/12 px-2.5 text-[11.5px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-white/12 active:scale-[0.98] transition cursor-pointer disabled:opacity-50"
              >
                <UploadSimple className="h-3.5 w-3.5 text-[#1D4ED8] dark:text-[#FACC15] shrink-0" weight="duotone" aria-hidden="true" />
                <span>Upload QR Photo</span>
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={isProcessing}
                onClick={() => void startCamera('back-capture')}
                className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl bg-white dark:bg-white/6 border border-slate-200 dark:border-white/12 px-2.5 text-[11.5px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-white/12 transition cursor-pointer disabled:opacity-50"
              >
                <Camera className="h-3.5 w-3.5 text-[#1D4ED8] dark:text-[#FACC15]" weight="duotone" aria-hidden="true" />
                <span>Capture Back ID</span>
              </button>
              <button
                type="button"
                disabled={isProcessing}
                onClick={() => backIdFileInputRef.current?.click()}
                className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl bg-white dark:bg-white/6 border border-slate-200 dark:border-white/12 px-2.5 text-[11.5px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-white/12 transition cursor-pointer disabled:opacity-50"
              >
                <UploadSimple className="h-3.5 w-3.5 text-[#1D4ED8] dark:text-[#FACC15]" weight="duotone" aria-hidden="true" />
                <span>Upload Back ID</span>
              </button>
            </div>
          </div>
        )}

        {/* Loading indicator */}
        {isProcessing && (
          <div className="flex items-center justify-center gap-2 rounded-2xl bg-blue-50 dark:bg-blue-500/12 p-3 text-xs font-semibold text-[#1D4ED8] dark:text-blue-200">
            <CircleNotch className="h-4 w-4 animate-spin shrink-0" weight="bold" aria-hidden="true" />
            <span>{processingLabel || 'Auto-extracting your UMak ID details...'}</span>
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

        {/* LIVE DIGITALIZED UMAK ID PRESET PREVIEW (FRONT / BACK / RAW SCAN) */}
        <div className="rounded-2xl bg-slate-50 dark:bg-white/5 border border-slate-200/80 dark:border-white/10 p-3.5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 min-w-0">
              <IdentificationCard className="h-4.5 w-4.5 shrink-0 text-[#1D4ED8] dark:text-[#FACC15]" weight="duotone" aria-hidden="true" />
              <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                Digitalized UMak ID Preview
              </p>
            </div>
            <div className="flex items-center gap-1 rounded-xl bg-slate-200/75 dark:bg-white/10 p-0.5">
              <button
                type="button"
                onClick={() => {
                  setShowCornerEditor(false);
                  setPreviewTab('front-preset');
                }}
                className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition cursor-pointer ${
                  previewTab === 'front-preset'
                    ? 'bg-[#1B365D] text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                Front
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowCornerEditor(false);
                  setPreviewTab('back-preset');
                }}
                className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition cursor-pointer ${
                  previewTab === 'back-preset'
                    ? 'bg-[#1B365D] text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                Back
              </button>
              {activeRawPhoto && (
                <button
                  type="button"
                  onClick={() => setPreviewTab('raw-photo')}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition cursor-pointer ${
                    previewTab === 'raw-photo'
                      ? 'bg-[#1D4ED8] text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  Photo
                </button>
              )}
            </div>
          </div>

          {previewTab === 'raw-photo' && showCornerEditor && rawSourceImage && activeQuad && detectedBounds ? (
            <IdCornerCropEditor
              rawSourceDataUrl={rawSourceImage}
              rawSourceAspect={rawSourceAspect}
              quad={activeQuad}
              autoDetectedQuad={detectedBounds.quad}
              onChangeQuad={(next) => setActiveQuad(next)}
              onApply={(finalQuad) => void applyQuadTransform(finalQuad, rotationDeg, true)}
              onResetFull={() => setActiveQuad(quadFromRect(0.01, 0.01, 0.98, 0.98))}
            />
          ) : (
            <div className="flex justify-center py-1">
              <div className="w-[218px] sm:w-[238px]">
                {previewTab === 'raw-photo' && activeRawPhoto ? (
                  <div
                    data-testid="portrait-id-preview"
                    className="relative aspect-[54/85.6] w-full overflow-hidden rounded-[18px] border-2 border-[#1D4ED8]/25 dark:border-[#FACC15]/35 bg-[#0B1F4B] shadow-lg"
                  >
                    <img
                      src={activeRawPhoto}
                      alt="Scanned Portrait UMak School ID preview"
                      className="h-full w-full object-cover"
                    />
                  </div>
                ) : (
                  <UmakIdPresetCard
                    side={previewTab === 'back-preset' ? 'back' : 'front'}
                    size="preview"
                    fullName={draftFullName}
                    studentNumber={draftStudentNumber}
                    collegeAcronym={draftCollegeAcronym}
                    collegeName={draftCollegeFullName}
                    program={draftProgram}
                    portraitPhotoUrl={draftPortraitPhoto || photoURL || null}
                    qrPayload={activeQrForPreview}
                    emergencyName={draftEmergencyName}
                    emergencyAddress={draftEmergencyAddress}
                    emergencyContact={draftEmergencyPhone}
                    isFaculty={isFaculty}
                  />
                )}
              </div>
            </div>
          )}

          {/* Raw photo crop controls only when inspecting Raw Photo tab */}
          {previewTab === 'raw-photo' && rawSourceImage && activeQuad && (
            <div className="grid grid-cols-3 gap-1.5">
              <button
                type="button"
                onClick={() => setUseDigitalFilter((prev) => !prev)}
                className={`inline-flex min-h-[36px] items-center justify-center gap-1 rounded-xl border px-2 text-[11px] font-bold transition cursor-pointer ${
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
                disabled={isProcessing}
                onClick={handleRotate90}
                className="inline-flex min-h-[36px] items-center justify-center gap-1 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-white/8 px-2 text-[11px] font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/15 transition cursor-pointer disabled:opacity-50"
              >
                <ArrowClockwise className="h-3.5 w-3.5 text-[#1D4ED8] dark:text-[#FACC15]" weight="bold" aria-hidden="true" />
                <span>Rotate 90°</span>
              </button>
              <button
                type="button"
                onClick={() => setShowCornerEditor((prev) => !prev)}
                className={`inline-flex min-h-[36px] items-center justify-center gap-1 rounded-xl border px-2 text-[11px] font-bold transition cursor-pointer ${
                  showCornerEditor
                    ? 'bg-amber-100 dark:bg-amber-400/20 border-amber-300 dark:border-amber-400/35 text-amber-900 dark:text-[#FEF08A]'
                    : 'bg-white dark:bg-white/8 border-slate-200 dark:border-white/15 text-slate-700 dark:text-slate-200'
                }`}
              >
                <Crop className="h-3.5 w-3.5" weight="bold" aria-hidden="true" />
                <span>{showCornerEditor ? 'Preview' : 'Corners'}</span>
              </button>
            </div>
          )}

          {/* Quick 1x1 Portrait Photo Replacement Row */}
          <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-200/70 dark:border-white/10">
            <span className="text-[11px] text-slate-600 dark:text-slate-300">
              {draftPortraitPhoto
                ? '1x1 portrait cropped from your ID'
                : 'Auto-crops 1x1 photo on scan, or pick one:'}
            </span>
            <button
              type="button"
              onClick={() => portraitFileInputRef.current?.click()}
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-xl bg-white dark:bg-white/10 border border-slate-200 dark:border-white/15 px-2.5 text-[11px] font-bold text-[#1D4ED8] dark:text-[#FACC15] hover:bg-slate-100 dark:hover:bg-white/15 cursor-pointer shrink-0"
            >
              <ImageIcon className="h-3.5 w-3.5" weight="duotone" aria-hidden="true" />
              <span>{draftPortraitPhoto ? 'Change 1x1 Photo' : 'Add 1x1 Photo'}</span>
            </button>
          </div>
        </div>

        {/* AUTO-EXTRACTED DIGITAL UMAK ID DETAILS (EDITABLE) */}
        <div className="rounded-2xl bg-slate-50 dark:bg-white/5 border border-slate-200/80 dark:border-white/10 p-3.5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-bold text-slate-900 dark:text-white">
              Extracted UMak ID Details
            </p>
            <span className="text-[10.5px] font-semibold text-slate-500 dark:text-slate-400">
              Live updates preset
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div>
              <label
                htmlFor="preset-full-name"
                className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1"
              >
                Full Name
              </label>
              <input
                id="preset-full-name"
                type="text"
                maxLength={80}
                value={draftFullName}
                onChange={(e) => setDraftFullName(e.target.value)}
                placeholder="e.g. DARRYL JAY T. CASTILLO"
                className="w-full min-h-[40px] rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#08132B] px-3 text-xs font-semibold text-slate-900 dark:text-white focus:border-[#1D4ED8] dark:focus:border-[#FACC15] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="preset-student-num"
                className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1"
              >
                {isFaculty ? 'Faculty / ID No.' : 'Student No.'}
              </label>
              <input
                id="preset-student-num"
                type="text"
                maxLength={24}
                value={draftStudentNumber}
                onChange={(e) => setDraftStudentNumber(e.target.value.toUpperCase())}
                placeholder="A12549628"
                className="w-full min-h-[40px] rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#08132B] px-3 text-xs font-mono font-bold text-slate-900 dark:text-white focus:border-[#1D4ED8] dark:focus:border-[#FACC15] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="preset-college-select"
              className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1"
            >
              College / School / Institute
            </label>
            <div className="flex items-center gap-2.5">
              {(() => {
                const selectedOpt = UMAK_ID_COLLEGE_OPTIONS.find(
                  (o) => o.acronym === draftCollegeAcronym.toUpperCase()
                );
                return (
                  <CollegeLogoBadge
                    acronym={selectedOpt?.acronym ?? (draftCollegeAcronym.toUpperCase() || 'UMAK')}
                    name={selectedOpt?.fullName ?? (draftCollegeFullName || 'University of Makati')}
                    logoUrl={selectedOpt?.logoUrl}
                    size="sm"
                    className="h-[42px] w-[42px]"
                  />
                );
              })()}
              <select
                id="preset-college-select"
                value={
                  useCustomCollegeInput ||
                  !UMAK_ID_COLLEGE_OPTIONS.some((o) => o.acronym === draftCollegeAcronym.toUpperCase())
                    ? '__CUSTOM__'
                    : draftCollegeAcronym.toUpperCase()
                }
                onChange={(e) => {
                  const val = e.target.value;
                  if (val === '__CUSTOM__') {
                    setUseCustomCollegeInput(true);
                    return;
                  }
                  setUseCustomCollegeInput(false);
                  setDraftCollegeAcronym(val);
                  const matched = UMAK_ID_COLLEGE_OPTIONS.find((o) => o.acronym === val);
                  setDraftCollegeFullName(matched?.fullName ?? resolveCollegeFromAcronym(val).fullName);
                }}
                className="min-w-0 flex-1 min-h-[42px] rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#08132B] px-3 text-xs font-bold text-slate-900 dark:text-white focus:border-[#1D4ED8] dark:focus:border-[#FACC15] focus:outline-none"
              >
                {(['College', 'School', 'Institute', 'Senior High'] as const).map((group) => (
                  <optgroup
                    key={group}
                    label={
                      group === 'College'
                        ? 'Colleges'
                        : group === 'School'
                        ? 'Schools'
                        : group === 'Institute'
                        ? 'Institutes'
                        : 'Senior High School'
                    }
                  >
                    {UMAK_ID_COLLEGE_OPTIONS.filter((o) => o.type === group).map((opt) => (
                      <option key={opt.acronym} value={opt.acronym}>
                        {opt.acronym} — {opt.fullName}
                      </option>
                    ))}
                  </optgroup>
                ))}
                <option value="__CUSTOM__">Other / Custom College Code...</option>
              </select>
            </div>

            {(useCustomCollegeInput ||
              !UMAK_ID_COLLEGE_OPTIONS.some((o) => o.acronym === draftCollegeAcronym.toUpperCase())) && (
              <div className="mt-2 grid grid-cols-3 gap-2">
                <input
                  id="preset-college-code"
                  type="text"
                  maxLength={10}
                  value={draftCollegeAcronym}
                  onChange={(e) => {
                    const val = e.target.value.toUpperCase();
                    setDraftCollegeAcronym(val);
                    const resolved = resolveCollegeFromAcronym(val);
                    setDraftCollegeFullName(resolved.fullName);
                  }}
                  placeholder="Acronym (e.g. COS)"
                  aria-label="Custom College Acronym"
                  className="col-span-1 min-h-[38px] rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#08132B] px-2.5 text-xs font-extrabold uppercase text-slate-900 dark:text-white focus:border-[#1D4ED8] dark:focus:border-[#FACC15] focus:outline-none"
                />
                <input
                  type="text"
                  maxLength={120}
                  value={draftCollegeFullName}
                  onChange={(e) => setDraftCollegeFullName(e.target.value)}
                  placeholder="Full College / Institute Name"
                  aria-label="Custom College Full Name"
                  className="col-span-2 min-h-[38px] rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#08132B] px-3 text-xs font-medium text-slate-900 dark:text-white focus:border-[#1D4ED8] dark:focus:border-[#FACC15] focus:outline-none"
                />
              </div>
            )}
          </div>

          <div>
            <label
              htmlFor="preset-program"
              className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1"
            >
              Degree Program / Course
            </label>
            <input
              id="preset-program"
              type="text"
              maxLength={120}
              value={draftProgram}
              onChange={(e) => setDraftProgram(e.target.value)}
              placeholder="BACHELOR OF SCIENCE IN INFORMATION TECHNOLOGY"
              className="w-full min-h-[40px] rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#08132B] px-3 text-xs font-medium text-slate-900 dark:text-white focus:border-[#1D4ED8] dark:focus:border-[#FACC15] focus:outline-none"
            />
          </div>

          {/* Back-of-ID Emergency Contact Details */}
          <div className="pt-2 border-t border-slate-200/70 dark:border-white/10 space-y-2">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Back of ID · In Case of Emergency (Optional)
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <input
                type="text"
                maxLength={80}
                value={draftEmergencyName}
                onChange={(e) => setDraftEmergencyName(e.target.value)}
                placeholder="Emergency Contact Name"
                aria-label="Emergency Contact Name"
                className="w-full min-h-[38px] rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#08132B] px-3 text-xs text-slate-900 dark:text-white focus:border-[#1D4ED8] dark:focus:border-[#FACC15] focus:outline-none"
              />
              <input
                type="text"
                maxLength={32}
                value={draftEmergencyPhone}
                onChange={(e) => setDraftEmergencyPhone(e.target.value)}
                placeholder="Contact Number (e.g. 09XX...)"
                aria-label="Emergency Contact Number"
                className="w-full min-h-[38px] rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#08132B] px-3 text-xs font-mono text-slate-900 dark:text-white focus:border-[#1D4ED8] dark:focus:border-[#FACC15] focus:outline-none"
              />
            </div>
            <input
              type="text"
              maxLength={180}
              value={draftEmergencyAddress}
              onChange={(e) => setDraftEmergencyAddress(e.target.value)}
              placeholder="Emergency Contact Address"
              aria-label="Emergency Contact Address"
              className="w-full min-h-[38px] rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#08132B] px-3 text-xs text-slate-900 dark:text-white focus:border-[#1D4ED8] dark:focus:border-[#FACC15] focus:outline-none"
            />
          </div>

          <label className="flex items-center justify-between gap-3 pt-1 border-t border-slate-200/70 dark:border-white/10 cursor-pointer">
            <span className="text-xs font-medium text-slate-700 dark:text-slate-200">
              Update my UMak One profile with these extracted details
            </span>
            <input
              type="checkbox"
              checked={syncToProfile}
              onChange={(e) => setSyncToProfile(e.target.checked)}
              className="h-4.5 w-4.5 rounded accent-[#1D4ED8] cursor-pointer"
            />
          </label>
        </div>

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
                    className="h-16 w-16"
                    role="img"
                    aria-label="Extracted School ID QR code preview"
                  >
                    <rect width={qrSvgPreview.size} height={qrSvgPreview.size} fill="#FFFFFF" />
                    <path d={qrSvgPreview.path} fill="#1B365D" />
                  </svg>
                </div>
                <div className="min-w-0 flex-1 space-y-1">
                  <p className="text-xs font-bold text-slate-900 dark:text-white">
                    {draftQrSource || 'Extracted from UMak ID'}
                  </p>
                  <p className="text-[11px] font-mono text-slate-600 dark:text-slate-300 truncate">
                    {maskSensitiveQrPreview(draftQr)}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                    Embedded right into the bottom-right corner of your Digitalized UMak ID.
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

              <div className="flex items-center justify-between gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => void startCamera('qr-only')}
                  className="text-xs font-semibold text-[#1D4ED8] dark:text-[#FACC15] hover:underline cursor-pointer"
                >
                  Rescan QR via camera
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDraftQr(null);
                    setReplaceAccountQr(false);
                  }}
                  className="text-xs font-semibold text-slate-500 dark:text-slate-400 hover:text-rose-600 cursor-pointer"
                >
                  Use default QR
                </button>
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs text-slate-600 dark:text-slate-300 flex-1 min-w-[180px]">
                No custom QR detected yet. Scanning your Front UMak ID automatically extracts its QR, or scan directly:
              </p>
              <button
                type="button"
                disabled={isProcessing}
                onClick={() => void startCamera('qr-only')}
                className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl bg-white dark:bg-white/10 border border-slate-200 dark:border-white/15 px-3 text-xs font-semibold text-slate-800 dark:text-white hover:bg-slate-100 dark:hover:bg-white/15 transition cursor-pointer shrink-0"
              >
                <Camera className="h-4 w-4 text-[#1D4ED8] dark:text-[#FACC15]" weight="duotone" aria-hidden="true" />
                <span>Scan QR Only</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </BottomSheet>
  );
};
