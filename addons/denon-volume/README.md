# Denon main zone volume

Local experiment based on [@jasonmeisel’s receiver work](https://github.com/rorygallagher2024/glasshouse/pull/3044).
Requires the Glasshouse prototype branch `prototype/external-volume`.
The public catalogue and released server do not offer this permission.

From the Glasshouse prototype checkout with the catalogue checkout alongside it as `denon`, run

```sh
d=../denon/addons/denon-volume
python3 "$d/build.py"
node "$d/check.cjs" "$d"/dist/*.ipk
```

The check inspects the package, simulates installation and webOS events, and
uses a local HTTP receiver. It never contacts a TV or a real receiver.

For a hardware trial with the prototype server installed, copy the IPK to
the TV and run `/var/lib/tvweb/tvwebctl install-addon /tmp/com.tvweb.addon.denon-volume_0.1.0_all.ipk`
over SSH. This records the manifest and grants the requested permission.
Sideloading the IPK alone will only install the status page. Enter the receiver's private IPv4 address in the add-on settings and enable
main zone volume. Select HDMI ARC and enable **Show the sound system's volume**.

The profile reads the main zone XML status on port 8080 and adds 80 to the dB
reading. Test half steps, mute, holding volume, standby and disconnecting the
receiver. Check whether TV volume events arrive on the target firmware and
whether an available but silent HDMI monitor prevents selection. The receiver's
own remote and dial may change the level without telling the TV.
