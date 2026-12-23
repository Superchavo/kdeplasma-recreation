const LAST_LINE = '         Starting plymouth-quit-wait.service - Hold until boot process finishes up...';
const bootLines = [
  ['','[    0.000000] Linux version 7.2.15-300.fc45.x86_64 (mockbuild@3f6c1e0a9b2d4c7e8a5f0b1d2c3e4f5a) (gcc (GCC) 16.2.1 20260815 (Red Hat 16.2.1-1), GNU ld version 2.46-3.fc45) #1 SMP PREEMPT_DYNAMIC Thu Dec 10 16:42:07 UTC 2026'],
  ['','[    0.000000] Command line: BOOT_IMAGE=(hd0,gpt2)/vmlinuz-7.2.15-300.fc45.x86_64 root=UUID=8d2f4c61-5a7e-4b19-9c3d-2e6f0a1b7c45 ro rootflags=subvol=root'],
  ['','[    0.042180] x86/fpu: Supporting XSAVE feature 0x001: \'x87 floating point registers\''],
  ['','[    0.184771] ACPI: Interpreter enabled'],
  ['','[    0.413026] PCI: Using configuration type 1 for base access'],
  ['','[    0.722405] usbcore: registered new interface driver usbfs'],
  ['','[    1.024881] nvme nvme0: pci function 0000:04:00.0'],
  ['ok','[  OK  ] Started systemd-udevd.service - Rule-based Manager for Device Events and Files.'],
  ['ok','[  OK  ] Reached target initrd-root-device.target - Initrd Root Device.'],
  ['','         Starting initrd-switch-root.service - Switch Root...'],
  ['','[    2.691132] systemd[1]: systemd 262-1.fc45 running in system mode (+PAM +AUDIT +SELINUX -APPARMOR +IMA +IPE +SMACK +SECCOMP -GCRYPT +GNUTLS +OPENSSL +ACL +BLKID +CURL +ELFUTILS +FIDO2 +IDN2 -IDN -IPTC +KMOD +LIBCRYPTSETUP +LIBFDISK +PCRE2 +PWQUALITY +P11KIT +QRENCODE +TPM2 +BZIP2 +LZ4 +XZ +ZLIB +ZSTD +BPF_FRAMEWORK +BTF +XKBCOMMON +UTMP +SYSVINIT +LIBARCHIVE)'],
  ['ok','[  OK  ] Reached target local-fs.target - Local File Systems.'],
  ['ok','[  OK  ] Started dbus-broker.service - D-Bus System Message Bus.'],
  ['ok','[  OK  ] Started NetworkManager.service - Network Manager.'],
  ['ok','[  OK  ] Started accounts-daemon.service - Accounts Service.'],
  ['','[    5.109318] [drm] Initialized i915 1.6.0 for 0000:00:02.0 on minor 1'],
  ['ok','[  OK  ] Started bluetooth.service - Bluetooth service.'],
  ['ok','[  OK  ] Started systemd-logind.service - User Login Management.'],
  ['ok','[  OK  ] Reached target sound.target - Sound Card.'],
  ['ok','[  OK  ] Started sssd.service - System Security Services Daemon.'],
  ['ok','[  OK  ] Finished systemd-user-sessions.service - Permit User Sessions.'],
  ['ok','[  OK  ] Started sddm.service - Simple Desktop Display Manager.'],
  ['ok','[  OK  ] Reached target graphical.target - Graphical Interface.'],
  ['', LAST_LINE]
];

export function startFedoraBoot() {
  const screen = document.querySelector('#fedora-boot');
  const login = document.querySelector('#plasma-login');
  if (!screen || !login) return;
  login.inert = true;
  const output = screen.querySelector('.fedora-terminal-lines');
  screen.classList.add('is-running');
  let index = 0;
  let logTimer;
  const showLogo = () => {
    clearInterval(logTimer);
    const terminal = screen.querySelector('.fedora-terminal');
    terminal.replaceChildren();
    terminal.hidden = true;
    screen.querySelector('.fedora-boot-logo').hidden = false;
    screen.querySelector('.fedora-boot-spinner').hidden = false;
    screen.classList.add('is-logo');
  };
  const printNext = () => {
    if (index >= bootLines.length) return;
    const [kind, line] = bootLines[index++];
    const row = document.createElement('div');
    row.className = 'fedora-terminal-line';
    if (kind) row.classList.add(kind);
    const ok = line.match(/^\[  OK  \](.*)$/);
    if (ok) {
      const tag = document.createElement('span');
      tag.className = 'fedora-ok';
      tag.textContent = 'OK';
      row.append('[  ', tag, '  ]', ok[1]);
    } else row.textContent = line;
    output.append(row);
    screen.querySelector('.fedora-terminal').scrollTop = output.scrollHeight;
    if (line === LAST_LINE) { clearInterval(logTimer); setTimeout(showLogo, 900); }
  };
  for (let n = 0; n < 5; n++) printNext();
  logTimer = setInterval(printNext, 590);
  setTimeout(() => {
    clearInterval(logTimer);
    while (index < bootLines.length) printNext();
    showLogo();
  }, 15000);
  setTimeout(() => {
    screen.hidden = true;
    login.inert = false;
    document.querySelector('#login-password')?.focus({ preventScroll: true });
    window.websim?.screenshotReady?.();
  }, 16800);
}
