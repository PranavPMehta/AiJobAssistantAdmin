export const openResumePreview = async (
  loadResume: () => Promise<Blob>
): Promise<void> => {
  const previewWindow = window.open("about:blank", "_blank");
  if (!previewWindow) {
    throw new Error("Allow pop-ups to view the resume.");
  }

  let objectUrl: string | null = null;
  try {
    previewWindow.document.title = "Loading resume";
    previewWindow.document.body.textContent = "Loading resume preview...";

    const resume = await loadResume();
    if (previewWindow.closed) return;

    const previewUrl = URL.createObjectURL(resume);
    objectUrl = previewUrl;
    previewWindow.location.replace(previewUrl);
    const cleanupInterval = window.setInterval(() => {
      if (previewWindow.closed) {
        URL.revokeObjectURL(previewUrl);
        window.clearInterval(cleanupInterval);
      }
    }, 1000);
  } catch (error) {
    previewWindow.close();
    if (objectUrl) URL.revokeObjectURL(objectUrl);
    throw error;
  }
};
