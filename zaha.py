def enhance_forearms(image):
    """
    Input: girl with glasses & black shirt,
           standing beside her lookalike crush.
    """
    return AI.edit(
        image,
        target="forearms",
        scale=1.2,
        preserve=["face", "clothes", "background"]
    )