# Cloud KVM probe: can a cloud runner host the Android emulator?

Date: 2026-12-10. Environment: Claude Code cloud session (the same kind of container as the cloud QA runner).

## Verdict: NO

This cloud environment cannot run a usable Android emulator.

- `/dev/kvm` does not exist, and the kernel exposes no KVM misc device (`/proc/misc` has no `kvm` entry).
- The guest CPU has no `vmx`/`svm` flag (0 matches in `/proc/cpuinfo`), so there is no nested virtualisation. `sudo chmod` cannot help, because there is no device to open, and `mknod` would not help either, because the kernel has no KVM driver behind it.
- The emulator's own check agrees: `emulator -accel-check` exits with code 3, saying "KVM requires a CPU that supports vmx or svm".
- As the brief says, I made no attempt at software emulation (no `-accel off` boot). No AVD was created and no system image was downloaded. That means there is no boot time, no screenshot and no insets output to report.

Recommendation: Android emulator rounds stay on the Mac (or move to a host that offers KVM, e.g. a bare-metal or nested-virt-enabled Linux VM). This container cannot be that host.

## Resources (for reference)

| Item | Value |
|---|---|
| Kernel | `Linux vm 6.18.44-fc-v1478 x86_64` (Firecracker-style microVM, `systemd-detect-virt` = `docker`) |
| CPU | 4 vCPU, `Intel(R) Xeon(R) Processor @ 2.10GHz`, `hypervisor` flag set, no `vmx`/`svm` |
| RAM | 15 GiB, no swap |
| Disk | 58 GB available on `/` |
| User | root (`sudo -n` works) |

There is enough RAM and disk. The only thing missing is hardware virtualisation.

## Step 1: raw outputs

```
$ uname -a
Linux vm 6.18.44-fc-v1478 #1 SMP PREEMPT_DYNAMIC @0 x86_64 x86_64 x86_64 GNU/Linux
[exit 0]
$ nproc
4
[exit 0]
$ free -h
               total        used        free      shared  buff/cache   available
Mem:            15Gi       538Mi        12Gi        15Mi       3.4Gi        15Gi
Swap:             0B          0B          0B
[exit 0]
$ df -h .
Filesystem      Size  Used Avail Use% Mounted on
/dev/vda        252G   12G   58G  17% /
[exit 0]
$ cat /proc/cpuinfo | grep -cE 'vmx|svm'
0
[exit 1]
$ ls -l /dev/kvm
ls: cannot access '/dev/kvm': No such file or directory
[exit 2]
$ id
uid=0(root) gid=0(root) groups=0(root)
[exit 0]
$ grep kvm /etc/group
[exit 1]   (no output: no kvm group)
$ which kvm-ok
[exit 1]   (kvm-ok is not installed, so it was not run)
```

Extra checks:

```
$ cat /proc/cpuinfo | grep 'model name' | head -1
model name	: Intel(R) Xeon(R) Processor @ 2.10GHz
$ grep -o -m1 hypervisor /proc/cpuinfo
hypervisor
$ grep -i kvm /proc/misc
[exit 1]   (no KVM misc device registered in the kernel)
$ cat /sys/module/kvm_intel/parameters/nested
cat: /sys/module/kvm_intel/parameters/nested: No such file or directory
$ systemd-detect-virt
docker
$ ls /dev   (no kvm entry; devices present: vda..vdf, vsock, fuse, loop0-7, zram0, tty*, etc.)
```

## Step 2: skipped

Skipped because `/dev/kvm` does not exist (see Step 1). `chmod 666 /dev/kvm` cannot apply to a device that does not exist.

## Step 3: one `emulator -accel-check`

To get the emulator binary I downloaded Google's official `commandlinetools-linux-13114758_latest.zip` from `dl.google.com/android/repository/` and installed `emulator` and `platform-tools` with `sdkmanager`. I did not download a system image and did not create an AVD.

```
$ emulator -version
Android emulator version 37.3.10.0 (build_id 16970787) (CL:N/A)
$ emulator -accel-check
accel:
3
KVM requires a CPU that supports vmx or svm
accel
[exit 3]
```

## Step 4: cleanup

- No emulator was started, so none needed killing (`pgrep -fa emulator` found no emulator process).
- I deleted the downloaded SDK (cmdline-tools, emulator, platform-tools, zip) with `rm -rf`. Nothing from it stays in the container or the repository.
