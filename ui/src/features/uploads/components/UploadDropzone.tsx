import { Button, Stack, Text } from '@mantine/core';
import { IconUpload } from '@tabler/icons-react';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import styles from './UploadDropzone.module.css';

type UploadDropzoneProps = {
  onFilesSelected: (files: File[]) => void;
  disabled?: boolean;
};

export function UploadDropzone({ onFilesSelected, disabled = false }: UploadDropzoneProps) {
  const { t } = useTranslation();
  const inputRef = useRef<HTMLInputElement>(null);
  const dragDepthRef = useRef(0);
  const [isDragOver, setIsDragOver] = useState(false);

  const pickFiles = (list: FileList | null) => {
    if (!list?.length) {
      return;
    }
    onFilesSelected(Array.from(list));
  };

  const dropzoneClass = [
    styles.dropzone,
    isDragOver && !disabled ? styles.dropzoneActive : '',
    disabled ? styles.dropzoneDisabled : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <Stack gap="sm">
      <input
        ref={inputRef}
        type="file"
        multiple
        hidden
        disabled={disabled}
        onChange={(e) => {
          pickFiles(e.currentTarget.files);
          e.currentTarget.value = '';
        }}
      />
      <div
        role="button"
        tabIndex={disabled ? -1 : 0}
        aria-disabled={disabled || undefined}
        aria-label={t('upload.dropzoneAria')}
        className={dropzoneClass}
        onKeyDown={(e) => {
          if (disabled) {
            return;
          }
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            inputRef.current?.click();
          }
        }}
        onDragEnter={(e) => {
          if (disabled) {
            return;
          }
          e.preventDefault();
          e.stopPropagation();
          dragDepthRef.current += 1;
          setIsDragOver(true);
        }}
        onDragOver={(e) => {
          if (disabled) {
            return;
          }
          e.preventDefault();
          e.stopPropagation();
        }}
        onDragLeave={(e) => {
          if (disabled) {
            return;
          }
          e.preventDefault();
          e.stopPropagation();
          dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
          if (dragDepthRef.current === 0) {
            setIsDragOver(false);
          }
        }}
        onDrop={(e) => {
          if (disabled) {
            return;
          }
          e.preventDefault();
          e.stopPropagation();
          dragDepthRef.current = 0;
          setIsDragOver(false);
          pickFiles(e.dataTransfer.files);
        }}
        onClick={() => {
          if (!disabled) {
            inputRef.current?.click();
          }
        }}
      >
        <IconUpload
          size={22}
          stroke={1.6}
          style={{
            color: isDragOver
              ? 'var(--mantine-color-vermilion-text)'
              : 'var(--mantine-color-dimmed)',
          }}
        />
        <Text size="sm" c={isDragOver ? undefined : 'dimmed'} fw={isDragOver ? 500 : undefined}>
          {t('upload.dropOrClick')}
        </Text>
      </div>
      <Button
        fullWidth
        leftSection={<IconUpload size={16} stroke={1.9} />}
        disabled={disabled}
        onClick={() => inputRef.current?.click()}
      >
        {t('upload.firstStepUpload')}
      </Button>
    </Stack>
  );
}
