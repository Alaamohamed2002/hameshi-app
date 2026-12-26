"""Response rules that keep the browser from caching what it must not."""


class NoStoreAuth:
    """Pages that depend on who is signed in are never kept by the browser cache.

    The service worker keeps the app shell itself, under its own key, and only when
    the response was a real app page; the login page must never sit in the HTTP cache,
    or an offline reload can land on a login screen.
    """

    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        response = self.get_response(request)
        path = request.path or ''
        if path.startswith('/accounts/') or path == '/':
            response['Cache-Control'] = 'no-store, must-revalidate'
            response['Pragma'] = 'no-cache'
        return response


class OfflineNewHome:
    """النسخة الأوفلاين بس: الباب بيوّدي على البناء الجديد.

    على السيرفر (من غير HAMESHI_OFFLINE) الكلاس ده مابيعملش حاجة خالص،
    فالراوتس بتاعة الموقع زي ما هي. جوه الباكدج الأوفلاين المتغير ده
    متظبط في «2 - Start Hameshi.bat»، فأي حد يفتح / أو /accounts/login/
    بيتحوّل على /new/ — يعني الاختصار القديم كمان بيوصل للنسخة الجديدة.
    """

    PATHS = ('/', '/accounts/login/', '/accounts/logout/')

    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        import os
        if os.environ.get('HAMESHI_OFFLINE') == '1':
            path = request.path or '/'
            if path in self.PATHS:
                from django.shortcuts import redirect
                return redirect('/new/')
        return self.get_response(request)


class CsrfOriginFallback:
    """لو المتصفح بعت POST على https من غير Origin ولا Referer، دجانجو بيرفض بـ«الـReferer ناقص».

    ده اللي حصل مع آلاء على صفحة الدخول: الصفحة كانت جايه من كاش عامل الخدمة، والمتصفح
    مبعتش ولا واحد من الهيدرين، فالدخول اترفض بـ403 وهي متصلة بالنت. بنكمّل الـOrigin من
    هوست الطلب نفسه (اللي المتصفح كان المفروض يبعته)، والتوكن لسه بيتحقق منه زي ما هو،
    فالحماية زي ما هي.
    """

    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        if (request.method == 'POST'
                and 'HTTP_ORIGIN' not in request.META
                and 'HTTP_REFERER' not in request.META):
            try:
                host = request.get_host()
            except Exception:
                host = ''
            if host:
                scheme = 'https' if request.is_secure() else 'http'
                request.META['HTTP_ORIGIN'] = '%s://%s' % (scheme, host)
        return self.get_response(request)
