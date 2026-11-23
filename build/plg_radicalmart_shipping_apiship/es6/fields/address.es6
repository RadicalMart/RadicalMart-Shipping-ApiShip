/*
 * @package     RadicalMart Shipping ApiShip Plugin
 * @subpackage  plg_radicalmart_shipping_apiship
 * @version     __DEPLOY_VERSION__
 * @author      RadicalMart Team - radicalmart.ru
 * @copyright   Copyright (c) 2026 RadicalMart. All rights reserved.
 * @license     GNU/GPL license: https://www.gnu.org/copyleft/gpl.html
 * @link        https://radicalmart.ru/
 */

"use strict";

import JoomlaAjax from "../utils/joomla-ajax.es6";
import MessagesService from "../utils/messages.es6";
import {ClassLoaderUtil} from "../utils/class-loader.es6";
import {ElementsUtil} from "../utils/elements.es6";
import {EventsUtil} from "../utils/events.es6";

class RadicalMartShippingApiShipFieldAddress {
	initialize = false;

	initialization(el_container) {
		if (this.initialize) {
			return;
		}

		this.attribute = 'radicalmart-shipping-apiship-field-address';
		this.el_container = el_container;
		this.options = Joomla.getOptions(el_container.id);
		this.messages = new MessagesService({
			prefix: 'ApiShip',
			owner: this,
			error: ElementsUtil.getElementByAttribute(this.attribute, 'error', el_container),
			loading: ElementsUtil.getElementByAttribute(this.attribute, 'loading', el_container)
		});

		let options = Joomla.getOptions('plg_radicalmart_shipping_apiship.field.address');
		if (!this.options || !options?.controller) {
			return;
		}

		try {
			this.ajax = new JoomlaAjax(options.controller);
			this.shipping = this.options.shipping || 0;
			this.el_field_string = /** @type {HTMLInputElement} */ (
				ElementsUtil.getElementByAttribute(this.attribute, 'input_string', el_container));
			this.el_fields = ElementsUtil.getElementsByAttribute(this.attribute, 'input_', el_container, '*=');
			this.el_validate_buttons = ElementsUtil.getElementsByAttribute(this.attribute, 'validate_button', el_container);

			this.el_validate_buttons.forEach((el_button) => {
				el_button.addEventListener('click', (event) => {
					event.preventDefault();
					this.validate().then();
				});
			});
			this.el_fields.forEach((el_field) => {
				el_field.addEventListener('focus', () => {
					this.userChange(el_field);
				});
			});

			this.initialize = true;
			EventsUtil.triggerCustomEvent('onRadicalMartShippingApiShipFieldAddressAfterInitialization',
				{instance: this}, el_container, this.constructor.name);

			if (this.el_field_string.value) {
				this.validate().then();
			}
		} catch (error) {
			this.messages.error(error);
		}
	}

	async validate() {
		this.messages.clean();
		this.messages.loading();

		let formData = new FormData();
		formData.set('shipping', this.shipping);
		this.el_fields.forEach((el_field) => {
			formData.set(el_field.getAttribute('data-validate-key'), el_field.value);
			el_field.classList.remove('invalid', 'uk-form-danger');
		});

		try {
			let response = await this.ajax.sendAjax('validateAddress', formData);
			if (!response.valid) {
				this.messages.error(response.message);
				response.empty_fields_keys.forEach((key) => {
					let el_field = ElementsUtil.getElementByAttribute(
						this.attribute, 'input_' + key, this.el_container);
					if (el_field) {
						el_field.classList.add('invalid', 'uk-form-danger');
					}
				});
			}

			Object.keys(response.values).forEach((key) => {
				let value = response.values[key],
					el_field = ElementsUtil.getElementByAttribute(
						this.attribute, 'input_' + key, this.el_container);
				if (el_field && el_field.value !== value) {
					el_field.value = value;
					el_field.dispatchEvent(new Event('change'));
				}
			});
			this.toggleValidateButtons();

			return response;
		} catch (error) {
			this.messages.error(error);
			this.el_field_string.value = '';
			this.el_field_string.dispatchEvent(new Event('change'));
			this.toggleValidateButtons();

			return null;
		} finally {
			this.messages.loading(false);
		}
	}

	userChange(el_field = null) {
		if (el_field) {
			el_field.classList.remove('invalid', 'uk-form-danger');
		}
		this.el_field_string.value = '';
		this.toggleValidateButtons();
	}

	toggleValidateButtons() {
		let show = !this.el_field_string.value;
		this.el_validate_buttons.forEach((el_button) => {
			el_button.style.display = (show) ? '' : 'none';
		});

		EventsUtil.triggerCustomEvent((show) ? 'address_not_valid' : 'address_valid',
			{instance: this}, this.el_container, this.constructor.name);
	}

}

// Loader
document.addEventListener('DOMContentLoaded', () => {
	ClassLoaderUtil.toElements(
		ElementsUtil.getElementsByAttribute('radicalmart-shipping-apiship-field-address', 'container'),
		RadicalMartShippingApiShipFieldAddress
	).forEach((item) => {
		item.instance.initialization(item.target);
	});
});
