from io import BytesIO

import qrcode
from qrcode.image.svg import SvgPathImage


def create_qr(token_url: str, image_format: str) -> tuple[bytes, str]:
    qr = qrcode.QRCode(
        box_size=10, border=4, error_correction=qrcode.constants.ERROR_CORRECT_M
    )
    qr.add_data(token_url)
    qr.make(fit=True)
    output = BytesIO()
    if image_format == "svg":
        qr.make_image(image_factory=SvgPathImage).save(output)
        return output.getvalue(), "image/svg+xml"
    qr.make_image(fill_color="black", back_color="white").save(output, format="PNG")
    return output.getvalue(), "image/png"
