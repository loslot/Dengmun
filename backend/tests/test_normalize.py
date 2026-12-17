import pytest

from app.services.normalize import InvalidIdentifier, normalize


@pytest.mark.parametrize(
    "raw,expected",
    [
        ("+855 12 345 678", ("phone", "+85512345678")),
        ("012345678", ("phone", "+85512345678")),
        ("012 345 678", ("phone", "+85512345678")),
        ("០១២៣៤៥៦៧៨", ("phone", "+85512345678")),
        ("855 12345678", ("phone", "+85512345678")),
        ("+1 (415) 555-2671", ("phone", "+14155552671")),
        ("123456789012", ("account", "123456789012")),
        ("https://www.Example.com/path?x=1", ("url", "example.com")),
        ("facebook.com/Some.Shop", ("handle", "facebook:some.shop")),
        ("https://t.me/ScamUser", ("handle", "telegram:scamuser")),
        ("@Scam_User", ("handle", "@scam_user")),
    ],
)
def test_normalize(raw, expected):
    p = normalize(raw)
    assert (p.type, p.value) == expected
    again = normalize(p.value)  # canonical values must be stable
    assert (again.type, again.value) == expected


@pytest.mark.parametrize("raw", ["", "hello", "a@b.com", "12", "facebook.com/groups", "+855 12"])
def test_invalid(raw):
    with pytest.raises(InvalidIdentifier):
        normalize(raw)
