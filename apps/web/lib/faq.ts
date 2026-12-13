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
    a: 'Open AirDelivery on both devices. Share the four-character code, link or QR code, or tap a device in Fast connect. Fast connect can show devices on the same network and recent devices that are online and visible.',
  },
  {
    q: 'Can Fast connect find a device on another network?',
    a: 'Yes. AirDelivery keeps up to 50 recent connections in this browser. “Show me to recent connections” is on by default; change it in Fast connect settings on the device you want to find. When that device is online and available, it appears in the same Fast connect list as nearby devices. The other person still has to accept your request.',
  },
  {
    q: 'Can I hide myself from Fast connect?',
    a: 'Yes. Both visibility switches are on by default. Open the settings gear next to Fast connect and turn off “Show me on this network” to stop appearing to nearby devices, or turn off “Show me to recent connections” to stop appearing to devices you connected with before. These controls are independent, and you can still see devices that are available.',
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
    text: 'Send the four-character code, copy the link, scan the QR code, or tap an available device in Fast connect.',
  },
  {
    name: 'Send files',
    text: 'Drop files or folders into the page. They stream directly to the other device over an encrypted WebRTC connection.',
  },
];
