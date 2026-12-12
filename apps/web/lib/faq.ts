export const faqs = [
  {
    q: 'Do my files get uploaded to a server?',
    a: 'No. AirDelivery sends bytes directly between the two browsers over an encrypted WebRTC data channel. The signaling server only exchanges connection details; it never receives file names or file contents. If a direct path is impossible, an encrypted TURN relay carries ciphertext.',
  },
  {
    q: 'Is there a file size limit?',
    a: 'There is no server-side size limit because files never touch a server. A chosen save folder streams any size straight to disk. Without one, small files stay in memory and larger ones use OPFS or the browser’s memory limit.',
  },
  {
    q: 'How do I connect the other device?',
    a: 'Open AirDelivery on both devices. Share the four-character code, the link, or the QR code. If both devices are on the same network, Fast connect lists them so you can tap instead of typing.',
  },
  {
    q: 'Does it work on phones, tablets and desktops?',
    a: 'Yes. Any modern browser with WebRTC support works: Chrome, Edge, Firefox and Safari. Phone to laptop, desktop to desktop, Android to iPhone — no app install or account is needed.',
  },
  {
    q: 'What if the connection is relayed?',
    a: 'A relay is used only when NAT or a firewall blocks a direct path. It still carries end-to-end encrypted bytes, just slower. The connection details panel shows whether you are direct or relayed and why.',
  },
  {
    q: 'What happens when I close the tab?',
    a: 'The drop ends and the transient buffers are released. Nothing is stored on our servers, so a transfer cannot be resumed from another device later. Keep both tabs open until the transfer finishes.',
  },
];

export const howToSteps = [
  {
    name: 'Open AirDelivery',
    text: 'Visit airdelivery.site on both devices. No account or install is required.',
  },
  {
    name: 'Share the drop',
    text: 'Send the four-character code, copy the link, or scan the QR code. On the same network, tap the device in Fast connect.',
  },
  {
    name: 'Send files',
    text: 'Drop files or folders into the page. They stream directly to the other device over an encrypted WebRTC connection.',
  },
];
