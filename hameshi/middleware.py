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
