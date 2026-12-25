"""ينتظر لحد ما السيرفر يرد 200، وبعدها يرجع 0. بيرجع 1 لو الوقت خلص.

بيستخدمه «2 - Start Hameshi.bat» عشان ما يفتحش المتصفح قبل ما السيرفر يبقى شغال.
الاستخدام: wait_for_server.py <url> <tries> [delay_seconds]
"""
import sys
import time
import urllib.request

def main():
    if len(sys.argv) < 3:
        print('usage: wait_for_server.py <url> <tries> [delay]')
        return 2
    url = sys.argv[1]
    tries = int(sys.argv[2])
    delay = float(sys.argv[3]) if len(sys.argv) > 3 else 0.7
    for i in range(tries):
        try:
            with urllib.request.urlopen(url, timeout=3) as r:
                if 200 <= r.status < 300:
                    print('up after %d tries' % (i + 1))
                    return 0
        except Exception:
            pass
        time.sleep(delay)
    print('not up after %d tries' % tries)
    return 1

if __name__ == '__main__':
    sys.exit(main())
