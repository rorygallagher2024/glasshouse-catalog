# Burn-in check

A [Glasshouse](https://github.com/rorygallagher2024/glasshouse) add-on that
fills the TV's screen with one colour or grey at a time, to look for burn-in,
stuck pixels and uneven patches.

![The start screen: Colours, Greys and Play all](screenshots/start.png)

## Using it

| Choice | What it shows |
| --- | --- |
| **Colours** | Red, green, blue, yellow, magenta and cyan |
| **Greys** | White, then 75%, 50%, 30%, 20%, 10% and 5% grey, then black |
| **Play all** | Every colour and grey in turn, 5 seconds each |

- **Left** and **Right** change the colour. **OK** plays or pauses. **Back**
  returns to the start, and closes it from there.
- With the Magic Remote's pointer, a click moves to the next colour.
- The colour's name goes after three seconds, so the whole screen can be seen.
  Up or Down shows it again.
- On the dashboard, the add-on's settings have the seconds on each colour
  (2 to 30). Colours, Greys and Play all can each be put on a remote button.

## What to look for

Burn-in is a shape that stays in the same place as the colour changes, such as
a channel logo or a scoreboard. It often shows on some colours and not others,
so look at them all. Faint vertical bands on the darkest greys are common on
OLED TVs, and are not burn-in.

It opens over whatever is on the TV, and closing it goes back there. It closes
by itself after ten minutes without a button, so a colour is not left on the
screen.

## Building it

`python3 build.py` writes the `.ipk` to `dist/` and prints its SHA-256. The
same source always gives the same file. It needs Python 3 and nothing else.

To try it on a TV:

```bash
scp dist/com.tvweb.addon.burn-in-check_1.0.0_all.ipk root@<tv-ip>:/tmp/
ssh root@<tv-ip> /var/lib/tvweb/tvwebctl install-addon /tmp/com.tvweb.addon.burn-in-check_1.0.0_all.ipk
```

It needs no permissions, and reads nothing but its own setting.
