import React, { useState, useRef, useEffect } from 'react';
import {
  Upload,
  FileText,
  FileSpreadsheet,
  FileCode,
  X,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Sparkles,
  RefreshCw,
  Layers,
  Database,
  Cpu,
} from 'lucide-react';
import { ingestDataset } from '../../api/client';
import { IngestResponse } from '../../types';

interface DataImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (result: IngestResponse) => void;
}

const SAMPLE_JSON = `[
  {
    "id": "cand-import-001",
    "full_name": "Soran Moradi",
    "primary_job_title": "Staff Software Engineer",
    "primary_company_name": "Nordic Tech Solutions",
    "primary_company_industry": "Information Technology and Services",
    "country": "Sweden",
    "locality": "Stockholm",
    "skills": ["TypeScript", "React", "Elasticsearch", "Python", "Kubernetes"],
    "inferred_years_experience": 8,
    "inferred_salary_range": "$120,000 - $145,000"
  },
  {
    "id": "cand-import-002",
    "full_name": "Daria Petrova",
    "primary_job_title": "Senior Data Scientist",
    "primary_company_name": "AI Cyber Labs",
    "primary_company_industry": "Computer Software",
    "country": "Germany",
    "locality": "Berlin",
    "skills": ["Machine Learning", "PyTorch", "Python", "SQL", "Deep Learning"],
    "inferred_years_experience": 6,
    "inferred_salary_range": "$105,000 - $130,000"
  }
]`;

const SAMPLE_CSV = `id,full_name,primary_job_title,primary_company_name,primary_company_industry,country,locality,skills,inferred_years_experience
cand-csv-001,Elena Rostova,Lead Frontend Architect,FinTech Global,Financial Services,United Kingdom,London,"['React','Next.js','TypeScript','CSS Architecture']",9
cand-csv-002,Marco Rossi,DevOps & Cloud Engineer,Alpine Cloud,Information Technology and Services,Switzerland,Zurich,"['AWS','Terraform','Docker','Kubernetes','CI/CD']",7`;

const SAMPLE_TXT = `Name: Arash Rahimi
Title: Senior Full Stack Developer
Company: Parsian Tech Group
Industry: Computer Software
Country: Sweden
City: Stockholm
Skills: React, Node.js, PostgreSQL, Docker, Redis
Experience: 7 years
Salary: $60,000 - $80,000

Name: Linnea Lindqvist
Title: Product Design Lead
Company: Scandinavian Digital
Industry: Design & Creative
Country: Sweden
City: Gothenburg
Skills: UI/UX, Figma, Design Systems, User Research, Prototyping
Experience: 10 years
Salary: $95,000 - $115,000`;

export const DataImportModal: React.FC<DataImportModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
}) => {
  const [activeTab, setActiveTab] = useState<'upload' | 'paste'>('upload');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [pastedText, setPastedText] = useState('');
  const [format, setFormat] = useState<string>('auto');
  const [isDragging, setIsDragging] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<IngestResponse | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const modalRef = useRef<HTMLDivElement>(null);

  // Close on Escape key press
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isSubmitting) {
        onClose();
      }
    };
    if (isOpen) {
      window.addEventListener('keydown', handleKeyDown);
      document.body.style.overflow = 'hidden';
    }
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = 'unset';
    };
  }, [isOpen, isSubmitting, onClose]);

  // Reset state when modal is opened
  useEffect(() => {
    if (isOpen) {
      setSelectedFile(null);
      setPastedText('');
      setError(null);
      setResult(null);
      setFormat('auto');
      setIsSubmitting(false);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      validateAndSetFile(file);
    }
  };

  const validateAndSetFile = (file: File) => {
    setError(null);
    const validExts = ['.json', '.jsonl', '.csv', '.txt'];
    const fileNameLower = file.name.toLowerCase();
    const isValid = validExts.some((ext) => fileNameLower.endsWith(ext));

    if (!isValid) {
      setError('Unsupported file format. Please provide a .json, .csv, or .txt file.');
      return;
    }

    if (file.size > 15 * 1024 * 1024) {
      setError('File size exceeds the 15 MB limit.');
      return;
    }

    setSelectedFile(file);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      validateAndSetFile(e.dataTransfer.files[0]);
    }
  };

  const handleSubmit = async () => {
    setError(null);
    setIsSubmitting(true);

    try {
      let fileToSend: File | Blob;
      let filename = 'dataset_file';
      let effectiveFormat = format === 'auto' ? undefined : format;

      if (activeTab === 'upload') {
        if (!selectedFile) {
          setError('Please select a dataset file to upload.');
          setIsSubmitting(false);
          return;
        }
        fileToSend = selectedFile;
        filename = selectedFile.name;
      } else {
        if (!pastedText.trim()) {
          setError('Please paste your dataset records into the text area.');
          setIsSubmitting(false);
          return;
        }
        const detectedExt = format === 'auto' ? 'json' : format;
        fileToSend = new Blob([pastedText.trim()], { type: 'text/plain;charset=utf-8' });
        filename = `pasted_records.${detectedExt}`;
      }

      const res = await ingestDataset(fileToSend, effectiveFormat, filename);
      setResult(res);
      onSuccess(res);
    } catch (err: any) {
      setError(err.message || 'An unexpected error occurred during dataset ingestion.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const formatFileSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 100,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '1.5rem',
        background: 'rgba(5, 8, 15, 0.75)',
        backdropFilter: 'blur(10px)',
        WebkitBackdropFilter: 'blur(10px)',
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget && !isSubmitting) onClose();
      }}
    >
      <div
        ref={modalRef}
        className="glass-panel"
        style={{
          width: '100%',
          maxWidth: '680px',
          maxHeight: '90vh',
          display: 'flex',
          flexDirection: 'column',
          background: 'var(--bg-secondary)',
          border: '1px solid var(--border-hover)',
          boxShadow: 'var(--shadow-lg)',
          overflow: 'hidden',
          animation: 'fade-in 0.2s cubic-bezier(0.16, 1, 0.3, 1)',
        }}
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-title"
      >
        {/* Header */}
        <div
          style={{
            padding: '1.25rem 1.5rem',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            borderBottom: '1px solid var(--border-subtle)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <div
              style={{
                width: '36px',
                height: '36px',
                borderRadius: 'var(--radius-sm)',
                background: 'var(--badge-blue-bg)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: 'var(--accent-primary)',
              }}
            >
              <Upload size={20} />
            </div>
            <div>
              <h2
                id="modal-title"
                style={{ fontSize: '1.15rem', fontWeight: 700, color: 'var(--text-primary)' }}
              >
                Import Candidate Dataset
              </h2>
              <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                Ingest & dual-index JSON, CSV, or plain text profiles in real-time
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="btn-secondary"
            style={{
              padding: '0.4rem',
              borderRadius: 'var(--radius-sm)',
              border: 'none',
              background: 'transparent',
              color: 'var(--text-muted)',
              cursor: isSubmitting ? 'not-allowed' : 'pointer',
            }}
            aria-label="Close modal"
          >
            <X size={20} />
          </button>
        </div>

        {/* Body Content */}
        <div style={{ padding: '1.5rem', overflowY: 'auto', flex: 1 }}>
          {/* Mode Tabs */}
          {!result && (
            <div
              style={{
                display: 'flex',
                background: 'var(--bg-tertiary)',
                borderRadius: 'var(--radius-sm)',
                padding: '0.25rem',
                marginBottom: '1.25rem',
                gap: '0.25rem',
              }}
            >
              <button
                type="button"
                onClick={() => {
                  setActiveTab('upload');
                  setError(null);
                }}
                style={{
                  flex: 1,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '0.5rem',
                  padding: '0.5rem',
                  borderRadius: 'var(--radius-xs)',
                  border: 'none',
                  fontSize: '0.85rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                  background: activeTab === 'upload' ? 'var(--accent-primary)' : 'transparent',
                  color: activeTab === 'upload' ? '#ffffff' : 'var(--text-secondary)',
                  transition: 'all 0.15s ease',
                }}
              >
                <Upload size={15} />
                <span>Upload File (.json, .csv, .txt)</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setActiveTab('paste');
                  setError(null);
                }}
                style={{
                  flex: 1,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '0.5rem',
                  padding: '0.5rem',
                  borderRadius: 'var(--radius-xs)',
                  border: 'none',
                  fontSize: '0.85rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                  background: activeTab === 'paste' ? 'var(--accent-primary)' : 'transparent',
                  color: activeTab === 'paste' ? '#ffffff' : 'var(--text-secondary)',
                  transition: 'all 0.15s ease',
                }}
              >
                <FileText size={15} />
                <span>Paste Records (Text / Raw Data)</span>
              </button>
            </div>
          )}

          {/* Success Result View */}
          {result && (
            <div
              className="chip-animate"
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                textAlign: 'center',
                padding: '1.5rem 1rem',
              }}
            >
              <div
                style={{
                  width: '56px',
                  height: '56px',
                  borderRadius: 'var(--radius-full)',
                  background: 'var(--badge-emerald-bg)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: 'var(--badge-emerald-text)',
                  marginBottom: '1rem',
                }}
              >
                <CheckCircle2 size={32} />
              </div>

              <h3
                style={{
                  fontSize: '1.25rem',
                  fontWeight: 700,
                  color: 'var(--text-primary)',
                  marginBottom: '0.4rem',
                }}
              >
                Ingestion Completed Successfully!
              </h3>
              <p
                style={{
                  fontSize: '0.85rem',
                  color: 'var(--text-secondary)',
                  marginBottom: '1.5rem',
                  maxWidth: '440px',
                }}
              >
                {result.message}
              </p>

              {/* Ingestion Metrics Grid */}
              <div
                style={{
                  width: '100%',
                  display: 'grid',
                  gridTemplateColumns: 'repeat(3, 1fr)',
                  gap: '0.75rem',
                  marginBottom: '1.5rem',
                }}
              >
                <div
                  style={{
                    background: 'var(--bg-tertiary)',
                    padding: '0.85rem',
                    borderRadius: 'var(--radius-sm)',
                    border: '1px solid var(--border-subtle)',
                  }}
                >
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginBottom: '0.25rem' }}>
                    Records Parsed
                  </div>
                  <div style={{ fontSize: '1.3rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                    {result.recordsParsed}
                  </div>
                  <div style={{ fontSize: '0.7rem', color: 'var(--accent-primary)', textTransform: 'uppercase' }}>
                    {result.detectedFormat}
                  </div>
                </div>

                <div
                  style={{
                    background: 'var(--bg-tertiary)',
                    padding: '0.85rem',
                    borderRadius: 'var(--radius-sm)',
                    border: '1px solid var(--border-subtle)',
                  }}
                >
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginBottom: '0.25rem' }}>
                    Sanitized & Normalized
                  </div>
                  <div style={{ fontSize: '1.3rem', fontWeight: 700, color: 'var(--badge-emerald-text)' }}>
                    {result.recordsSanitized}
                  </div>
                  <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                    {result.durationMs}ms total
                  </div>
                </div>

                <div
                  style={{
                    background: 'var(--bg-tertiary)',
                    padding: '0.85rem',
                    borderRadius: 'var(--radius-sm)',
                    border: '1px solid var(--border-subtle)',
                  }}
                >
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginBottom: '0.25rem' }}>
                    Dual-Indexed
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'center', gap: '0.6rem', alignItems: 'center' }}>
                    <span style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '0.2rem' }}>
                      <Cpu size={13} style={{ color: 'var(--accent-primary)' }} /> ES: {result.indexed.elasticsearch.success}
                    </span>
                    <span style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '0.2rem' }}>
                      <Database size={13} style={{ color: 'var(--badge-amber-text)' }} /> DB: {result.indexed.sqlite.success}
                    </span>
                  </div>
                  <div style={{ fontSize: '0.7rem', color: 'var(--badge-emerald-text)', marginTop: '0.2rem' }}>
                    100% Synced
                  </div>
                </div>
              </div>

              {/* Action Buttons */}
              <div style={{ display: 'flex', gap: '0.75rem', width: '100%', justifyContent: 'center' }}>
                <button
                  type="button"
                  onClick={() => {
                    setResult(null);
                    setSelectedFile(null);
                    setPastedText('');
                  }}
                  className="btn-secondary"
                  style={{ padding: '0.6rem 1.25rem' }}
                >
                  <RefreshCw size={15} />
                  <span>Import Another File</span>
                </button>

                <button
                  type="button"
                  onClick={onClose}
                  className="btn-primary"
                  style={{ padding: '0.6rem 1.5rem' }}
                >
                  <CheckCircle2 size={15} />
                  <span>Done & Explore Candidates</span>
                </button>
              </div>
            </div>
          )}

          {/* Form Content (When not showing result) */}
          {!result && (
            <>
              {/* Tab 1: File Upload */}
              {activeTab === 'upload' && (
                <div>
                  <input
                    ref={fileInputRef}
                    id="dataset-file-input"
                    data-testid="dataset-file-input"
                    type="file"
                    accept=".json,.jsonl,.csv,.txt"
                    style={{ display: 'none' }}
                    onChange={handleFileChange}
                  />

                  {/* Dropzone */}
                  <div
                    id="dataset-dropzone"
                    onDragOver={handleDragOver}
                    onDragLeave={handleDragLeave}
                    onDrop={handleDrop}
                    onClick={() => fileInputRef.current?.click()}
                    style={{
                      border: `2px dashed ${isDragging ? 'var(--accent-primary)' : 'var(--border-hover)'}`,
                      borderRadius: 'var(--radius-md)',
                      padding: '2.5rem 1.5rem',
                      textAlign: 'center',
                      background: isDragging ? 'var(--badge-blue-bg)' : 'var(--bg-tertiary)',
                      cursor: 'pointer',
                      transition: 'all 0.2s ease',
                      marginBottom: '1rem',
                    }}
                  >
                    <div
                      style={{
                        width: '48px',
                        height: '48px',
                        borderRadius: 'var(--radius-full)',
                        background: 'var(--bg-secondary)',
                        margin: '0 auto 1rem',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        color: 'var(--accent-primary)',
                        boxShadow: 'var(--shadow-sm)',
                      }}
                    >
                      <Upload size={22} />
                    </div>

                    <p style={{ fontSize: '0.95rem', fontWeight: 600, color: 'var(--text-primary)', marginBottom: '0.35rem' }}>
                      Drag and drop your file here, or{' '}
                      <span style={{ color: 'var(--accent-primary)', textDecoration: 'underline' }}>
                        Browse Computer
                      </span>
                    </p>
                    <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                      Supports JSON / JSONL, CSV, and Plain TXT (Up to 15 MB)
                    </p>

                    {/* Format Badges */}
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'center',
                        gap: '0.5rem',
                        marginTop: '1rem',
                      }}
                    >
                      <span
                        style={{
                          fontSize: '0.7rem',
                          padding: '0.2rem 0.55rem',
                          borderRadius: 'var(--radius-xs)',
                          background: 'var(--badge-blue-bg)',
                          color: 'var(--badge-blue-text)',
                          fontWeight: 600,
                          display: 'flex',
                          alignItems: 'center',
                          gap: '0.3rem',
                        }}
                      >
                        <FileCode size={12} /> JSON / JSONL
                      </span>
                      <span
                        style={{
                          fontSize: '0.7rem',
                          padding: '0.2rem 0.55rem',
                          borderRadius: 'var(--radius-xs)',
                          background: 'var(--badge-emerald-bg)',
                          color: 'var(--badge-emerald-text)',
                          fontWeight: 600,
                          display: 'flex',
                          alignItems: 'center',
                          gap: '0.3rem',
                        }}
                      >
                        <FileSpreadsheet size={12} /> CSV
                      </span>
                      <span
                        style={{
                          fontSize: '0.7rem',
                          padding: '0.2rem 0.55rem',
                          borderRadius: 'var(--radius-xs)',
                          background: 'var(--badge-amber-bg)',
                          color: 'var(--badge-amber-text)',
                          fontWeight: 600,
                          display: 'flex',
                          alignItems: 'center',
                          gap: '0.3rem',
                        }}
                      >
                        <FileText size={12} /> TXT / Resumes
                      </span>
                    </div>
                  </div>

                  {/* Selected File Card */}
                  {selectedFile && (
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        padding: '0.75rem 1rem',
                        background: 'var(--bg-tertiary)',
                        borderRadius: 'var(--radius-sm)',
                        border: '1px solid var(--border-active)',
                        marginBottom: '1.25rem',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', overflow: 'hidden' }}>
                        <div
                          style={{
                            padding: '0.45rem',
                            borderRadius: 'var(--radius-xs)',
                            background: 'var(--badge-blue-bg)',
                            color: 'var(--accent-primary)',
                          }}
                        >
                          <FileText size={18} />
                        </div>
                        <div style={{ overflow: 'hidden' }}>
                          <div
                            style={{
                              fontSize: '0.85rem',
                              fontWeight: 600,
                              color: 'var(--text-primary)',
                              textOverflow: 'ellipsis',
                              overflow: 'hidden',
                              whiteSpace: 'nowrap',
                            }}
                          >
                            {selectedFile.name}
                          </div>
                          <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                            {formatFileSize(selectedFile.size)}
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedFile(null);
                        }}
                        style={{
                          border: 'none',
                          background: 'transparent',
                          color: 'var(--text-muted)',
                          cursor: 'pointer',
                          padding: '0.35rem',
                          borderRadius: 'var(--radius-xs)',
                        }}
                        title="Remove file"
                      >
                        <X size={16} />
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* Tab 2: Direct Text Paste */}
              {activeTab === 'paste' && (
                <div>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      marginBottom: '0.5rem',
                    }}
                  >
                    <label style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-secondary)' }}>
                      Paste Raw Dataset Records
                    </label>

                    {/* Quick Sample Template Buttons */}
                    <div style={{ display: 'flex', gap: '0.35rem' }}>
                      <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', alignSelf: 'center', marginRight: '0.2rem' }}>
                        Load Sample:
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setPastedText(SAMPLE_JSON);
                          setFormat('json');
                          setError(null);
                        }}
                        style={{
                          padding: '0.2rem 0.5rem',
                          borderRadius: 'var(--radius-xs)',
                          border: '1px solid var(--border-subtle)',
                          background: 'var(--bg-tertiary)',
                          color: 'var(--badge-blue-text)',
                          fontSize: '0.72rem',
                          fontWeight: 600,
                          cursor: 'pointer',
                        }}
                      >
                        JSON
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setPastedText(SAMPLE_CSV);
                          setFormat('csv');
                          setError(null);
                        }}
                        style={{
                          padding: '0.2rem 0.5rem',
                          borderRadius: 'var(--radius-xs)',
                          border: '1px solid var(--border-subtle)',
                          background: 'var(--bg-tertiary)',
                          color: 'var(--badge-emerald-text)',
                          fontSize: '0.72rem',
                          fontWeight: 600,
                          cursor: 'pointer',
                        }}
                      >
                        CSV
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setPastedText(SAMPLE_TXT);
                          setFormat('txt');
                          setError(null);
                        }}
                        style={{
                          padding: '0.2rem 0.5rem',
                          borderRadius: 'var(--radius-xs)',
                          border: '1px solid var(--border-subtle)',
                          background: 'var(--bg-tertiary)',
                          color: 'var(--badge-amber-text)',
                          fontSize: '0.72rem',
                          fontWeight: 600,
                          cursor: 'pointer',
                        }}
                      >
                        TXT
                      </button>
                    </div>
                  </div>

                  <textarea
                    rows={8}
                    value={pastedText}
                    onChange={(e) => {
                      setPastedText(e.target.value);
                      setError(null);
                    }}
                    placeholder="Paste JSON array, CSV table with headers, or Plain Text profile details..."
                    style={{
                      width: '100%',
                      background: 'var(--bg-tertiary)',
                      border: '1px solid var(--border-subtle)',
                      borderRadius: 'var(--radius-sm)',
                      padding: '0.75rem',
                      fontSize: '0.8rem',
                      fontFamily: 'var(--font-mono)',
                      color: 'var(--text-primary)',
                      resize: 'vertical',
                      outline: 'none',
                      marginBottom: '1rem',
                      lineHeight: '1.45',
                    }}
                  />
                </div>
              )}

              {/* Format Selection Option */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '0.75rem',
                  background: 'var(--bg-tertiary)',
                  borderRadius: 'var(--radius-sm)',
                  border: '1px solid var(--border-subtle)',
                  marginBottom: '1.25rem',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <Layers size={16} style={{ color: 'var(--accent-primary)' }} />
                  <div>
                    <div style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-primary)' }}>
                      Parser Format Strategy
                    </div>
                    <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                      Let engine auto-detect or choose explicit schema
                    </div>
                  </div>
                </div>

                <select
                  value={format}
                  onChange={(e) => setFormat(e.target.value)}
                  style={{
                    background: 'var(--bg-secondary)',
                    border: '1px solid var(--border-subtle)',
                    color: 'var(--text-primary)',
                    borderRadius: 'var(--radius-xs)',
                    padding: '0.35rem 0.65rem',
                    fontSize: '0.8rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                    outline: 'none',
                  }}
                >
                  <option value="auto">Auto-Detect (Recommended)</option>
                  <option value="json">JSON / JSONL</option>
                  <option value="csv">CSV (Comma-Separated)</option>
                  <option value="txt">TXT (Raw Resumes / Plain Text)</option>
                </select>
              </div>

              {/* Error Message Banner */}
              {error && (
                <div
                  className="chip-animate"
                  style={{
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: '0.5rem',
                    padding: '0.75rem 1rem',
                    borderRadius: 'var(--radius-sm)',
                    background: 'rgba(239, 68, 68, 0.12)',
                    border: '1px solid rgba(239, 68, 68, 0.3)',
                    color: '#f87171',
                    fontSize: '0.82rem',
                    marginBottom: '1.25rem',
                  }}
                >
                  <AlertCircle size={17} style={{ flexShrink: 0, marginTop: '2px' }} />
                  <div style={{ flex: 1 }}>{error}</div>
                </div>
              )}

              {/* Action Buttons */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'flex-end',
                  gap: '0.75rem',
                  borderTop: '1px solid var(--border-subtle)',
                  paddingTop: '1.25rem',
                }}
              >
                <button
                  type="button"
                  onClick={onClose}
                  disabled={isSubmitting}
                  className="btn-secondary"
                  style={{ padding: '0.55rem 1.15rem' }}
                >
                  Cancel
                </button>

                <button
                  type="button"
                  onClick={handleSubmit}
                  disabled={isSubmitting || (activeTab === 'upload' && !selectedFile) || (activeTab === 'paste' && !pastedText.trim())}
                  className="btn-primary"
                  style={{
                    padding: '0.55rem 1.4rem',
                    opacity:
                      isSubmitting ||
                      (activeTab === 'upload' && !selectedFile) ||
                      (activeTab === 'paste' && !pastedText.trim())
                        ? 0.6
                        : 1,
                    cursor:
                      isSubmitting ||
                      (activeTab === 'upload' && !selectedFile) ||
                      (activeTab === 'paste' && !pastedText.trim())
                        ? 'not-allowed'
                        : 'pointer',
                  }}
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 size={16} className="spinner" />
                      <span>Processing & Dual-Indexing...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles size={16} />
                      <span>Ingest & Index Dataset</span>
                    </>
                  )}
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
