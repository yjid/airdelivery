export async function flattenFileList(
  items: FileList | File[] | DataTransferItemList,
): Promise<File[]> {
  const files: File[] = [];

  async function traverseEntry(entry: any) {
    if (entry.isFile) {
      const file: File = await new Promise((resolve) => entry.file(resolve));
      files.push(file);
    } else if (entry.isDirectory) {
      const reader = entry.createReader();
      const entries = await new Promise<any[]>((resolve) => reader.readEntries(resolve));
      for (const entry of entries) await traverseEntry(entry);
    }
  }

  if (Array.isArray(items)) return items;
  if (typeof FileList !== 'undefined' && items instanceof FileList) return Array.from(items);

  const dataTransfer = items as DataTransferItemList;
  for (let i = 0; i < dataTransfer.length; i++) {
    const entry = (dataTransfer[i] as any).webkitGetAsEntry?.();
    if (entry) await traverseEntry(entry);
  }
  return files;
}
